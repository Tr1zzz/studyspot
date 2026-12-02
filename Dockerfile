FROM node:24-alpine AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY public ./public
RUN npm run build

FROM maven:3.9.12-eclipse-temurin-25 AS backend
WORKDIR /app
COPY backend/pom.xml ./
COPY backend/src/main ./src/main
COPY --from=frontend /app/dist ./src/main/resources/static
RUN --mount=type=cache,target=/root/.m2 mvn -B --no-transfer-progress -DskipTests package

FROM eclipse-temurin:25-jre-alpine
WORKDIR /app
RUN addgroup -S studyspot && adduser -S -G studyspot studyspot
COPY --from=backend /app/target/studyspot.jar ./
USER studyspot
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "studyspot.jar"]
