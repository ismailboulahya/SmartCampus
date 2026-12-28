pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        timeout(time: 60, unit: 'MINUTES')
    }

    environment {
        IMAGE = 'ghcr.io/ismailboulahya/smartcampus'
    }

    stages {
        stage('Checkout') {
            steps {
                script { env.GIT_COMMIT = checkout(scm).GIT_COMMIT }
            }
        }

        stage('Build & Test') {
            steps { sh 'sh ./mvnw -B -ntp clean package -Dexec.skip=true' }
        }

        stage('Build Image') {
            steps { sh 'docker build -t $IMAGE:$GIT_COMMIT -t $IMAGE:main .' }
        }

        stage('Push GHCR') {
            environment { GHCR = credentials('ghcr-smartcampus') }
            steps {
                sh 'echo "$GHCR_PSW" | docker login ghcr.io -u "$GHCR_USR" --password-stdin'
                sh 'docker push $IMAGE:$GIT_COMMIT'
                sh 'docker push $IMAGE:main'
            }
            post {
                always { sh 'docker logout ghcr.io' }
            }
        }

        stage('Create Resources') {
            environment { KUBE_CONFIG_PATH = credentials('minikube-kubeconfig') }
            steps {
                dir('infra/kubernetes') {
                    sh 'terraform init -input=false'
                    // Reprend le namespace s'il existe déjà ; sinon "apply" le crée.
                    sh 'terraform state list | grep -q . || terraform import kubernetes_namespace_v1.smartcampus smartcampus-local || true'
                    sh 'terraform apply -input=false -auto-approve'
                }
            }
        }

        stage('Configure & Deploy') {
            environment {
                KUBECONFIG = credentials('minikube-kubeconfig')
                SECRETS_FILE = credentials('smartcampus-secrets')
                GHCR = credentials('ghcr-smartcampus')
            }
            steps { sh 'ansible-playbook infra/ansible/site.yml' }
        }
    }

    post {
        always { junit allowEmptyResults: true, testResults: 'target/surefire-reports/*.xml' }
        success { archiveArtifacts artifacts: 'target/*.jar' }
    }
}
