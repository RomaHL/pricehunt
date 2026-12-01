# PriceHunt

Live shipping price search across seven simulated suppliers, streamed to an Angular client over Server-Sent Events, with persisted, filterable history.

## Prerequisites

- [.NET SDK 11](https://dotnet.microsoft.com/download) (pinned in `global.json`)
- [Node.js](https://nodejs.org/) 22.22+, 24.15+ or 26+

## How to run

Server (http://localhost:5080, API reference at http://localhost:5080/scalar):

```bash
dotnet run --project server/PriceHunt.Api
```

Client (http://localhost:4200, proxies `/api` to the server; installs dependencies on first run):

```bash
cd client && npm start
```

## Tests and checks

```bash
dotnet test
cd client && npm test
cd client && npm run lint
```

## Documentation

- [Assignment](docs/ASSIGNMENT.md)
- [Design](docs/DESIGN.md)
- [AI usage](docs/AI_USAGE.md)
