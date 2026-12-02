# SoleriaCore Web-Shop

Public static frontend for SoleriaCore Web-Shop.

## Deployment
This repository publishes the static website through GitHub Pages. The source bundle is stored as `SoleriaCore-Web-Shop-GitHub-Pages.zip`; the GitHub Actions workflow extracts it to the Pages artifact.

The site uses a browser-safe Supabase publishable key. Never store a service-role key, wallet server HMAC secret, or other private credentials in this repository.

After the first successful Pages deployment, set the following Supabase Auth URL configuration:
- Site URL: https://nuridenek.github.io/soleriacore-webshop/
- Redirect URL: https://nuridenek.github.io/soleriacore-webshop/**
