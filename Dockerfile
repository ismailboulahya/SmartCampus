# Construction du frontend avec Node.js.
FROM node:22-bookworm-slim AS web

WORKDIR /web
# Définit le répertoire de travail du frontend.

COPY frontend/package*.json ./
# Copie les fichiers de dépendances npm.

RUN npm ci --no-audit --no-fund
# Installe les dépendances en respectant le package-lock.json.

COPY frontend/ ./
# Copie le reste du code source du frontend.

RUN npm run build
# Compile le frontend et génère les fichiers statiques dans dist.


# Construction du backend avec Maven et Java 17.
FROM maven:3.9-eclipse-temurin-17 AS build

WORKDIR /src
# Définit le répertoire de travail du backend.

COPY pom.xml .
# Copie le fichier de configuration Maven.

RUN mvn -B -q dependency:go-offline
# Télécharge les dépendances nécessaires avant la compilation.

COPY src ./src
# Copie le code source du backend.

COPY --from=web /web/dist ./frontend/dist
# Récupère les fichiers compilés du frontend depuis la première étape.

RUN mvn -B -q clean package -DskipTests -Dexec.skip=true
# Compile le backend et génère le fichier JAR sans exécuter les tests.


# Création de l'image finale légère pour l'exécution.
FROM eclipse-temurin:17-jre

WORKDIR /app
# Définit le répertoire dans lequel l'application sera exécutée.

COPY --from=build /src/target/SmartCampus-1.0-SNAPSHOT.jar app.jar
# Copie uniquement le fichier JAR depuis l'étape de compilation.

EXPOSE 8080
# Indique que l'application utilise le port 8080.

ENTRYPOINT ["java", "-jar", "app.jar"]
# Définit la commande exécutée au démarrage du conteneur.
