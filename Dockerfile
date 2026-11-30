# Imagen para desplegar Fast Food en Render: un solo servicio con el frontend y la API.
# Las claves no van en la imagen; Render las entrega como variables de entorno.

# 1) Compila el frontend de Angular.
FROM node:24-alpine AS frontend
WORKDIR /app/front-end
COPY front-end/package.json front-end/package-lock.json ./
RUN npm ci
COPY front-end/ ./
RUN npx ng build

# 2) Empaqueta Spring Boot con la página de Angular dentro de static/.
FROM eclipse-temurin:21-jdk AS backend
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline
COPY src src
COPY --from=frontend /app/front-end/dist/front-end/browser src/main/resources/static
# Las pruebas se ejecutan en local con mvnw test; aquí solo se genera el .jar.
RUN ./mvnw -B -q package -Dmaven.test.skip=true

# 3) Imagen final: solo Java 21 y el .jar.
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=backend /app/target/*.jar app.jar
# La aplicación corre con un usuario sin privilegios, no como root: si alguien lograra
# ejecutar código dentro del contenedor, no podría modificar el sistema.
RUN groupadd --system app && useradd --system --gid app --no-create-home app
USER app
EXPOSE 8080
# Usa como máximo el 75 % de la memoria del servicio (el plan gratuito de Render tiene 512 MB).
# Hora de Lima: los servidores de Render usan UTC y las fechas de los pedidos saldrían 5 horas adelantadas.
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-Duser.timezone=America/Lima", "-jar", "app.jar"]
