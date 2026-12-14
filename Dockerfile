# Letakkan di AKAR repositori (sejajar dengan folder backend dan frontend).
FROM golang:1.22-alpine AS build
WORKDIR /src
COPY backend/ ./
RUN CGO_ENABLED=0 go build -ldflags "-s -w" -o /out/app ./cmd/server

FROM alpine:3.20
RUN apk add --no-cache ca-certificates
COPY --from=build /out/app /app
ENV PORT=8080
EXPOSE 8080
CMD ["/app"]