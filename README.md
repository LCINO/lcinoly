# Lcinoly

Hello! How are you? Could you tell me which languages or frameworks you use to build websites and web applications?

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://lcinoly.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/b69dc170-102c-4670-a051-0b8e6c2b9fe1).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## MCP, CLI and REST API

- MCP server: `https://<your-domain>/mcp` (OAuth sign-in; add it as a custom connector).
- CLI: `npm install -g https://<your-domain>/cli/lcinoly-cli.tgz`, then `lcinoly login`.
- REST API: `https://<your-domain>/api/v1/{me,links,domains,bio-pages}` with the same sign-in.
- Server setup: add a secret named `LCINOLY_OAUTH_SECRET` (32+ random characters) to the
  Worker. Changing it signs every connected app out. No database changes are needed.
