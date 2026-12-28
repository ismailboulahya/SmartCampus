# SmartCampus sur Minikube

La pipeline `Jenkinsfile` fait, dans l'ordre : build et tests, image Docker, envoi vers GHCR, création du namespace avec Terraform (`infra/kubernetes`), puis configuration et déploiement avec Ansible (`infra/ansible/site.yml`). Les fichiers de `k8s/` sont utilisés tels quels.

## Avant le premier lancement

1. Démarrer Minikube. Le conteneur Jenkins doit être sur le réseau Docker `minikube`.
2. Créer le kubeconfig de Jenkins, hors du dépôt :

   ```powershell
   (kubectl config view --minify --flatten --context minikube) -replace 'server: https://127\.0\.0\.1:\d+', 'server: https://minikube:8443' | Set-Content -Encoding ascii $env:USERPROFILE\kubeconfig-jenkins.yaml
   ```

3. Dans Jenkins, ajouter deux credentials de type *Secret file* :
   - `minikube-kubeconfig` : le fichier ci-dessus (le supprimer ensuite) ;
   - `smartcampus-secrets` : un fichier avec une ligne `CLE=valeur`, sans guillemets, pour chaque clé.

   ```text
   POSTGRES_PASSWORD=
   JWT_SECRET=
   REGISTRATION_ENCRYPTION_KEY=
   SUPER_ADMIN_PASSWORD=
   RESEND_API_KEY=
   MICROSOFT_CLIENT_ID=
   MICROSOFT_TENANT_ID=
   MICROSOFT_CLIENT_SECRET=
   ```

   Les trois clés `MICROSOFT_*` sont facultatives : retirer les lignes si elles ne sont pas utilisées. Si le Secret existe déjà dans le cluster, la pipeline ne le modifie pas.

4. Sauvegarder la base si elle existe déjà (`cmd /c` garde les accents intacts) :

   ```powershell
   cmd /c "kubectl --context minikube -n smartcampus-local exec deployment/postgres -- pg_dump -U smartcampus -d smartcampus --clean --if-exists > %USERPROFILE%\smartcampus.sql"
   ```

## Ouvrir l'application

```powershell
kubectl --context minikube -n smartcampus-local port-forward svc/smartcampus 8020:80
```

Puis ouvrir `http://localhost:8020`.

## Sur un nouveau cluster

- Refaire les étapes « Avant le premier lancement » avec le nouveau kubeconfig.
- Connexion Microsoft : renseigner les trois clés `MICROSOFT_*` et garder l'URI `http://localhost:8020/login/oauth2/code/microsoft` dans Microsoft Entra. Entra n'affiche plus un client secret existant : le copier depuis l'ancien cluster ou en créer un nouveau.
- Restaurer la sauvegarde de la base pour garder les comptes déjà liés.
- Les réglages `SMTP_*` et `REGISTRATION_FROM` ont été ajoutés à la main sur l'ancien Deployment : ils sont à remettre pour l'envoi des e-mails.
