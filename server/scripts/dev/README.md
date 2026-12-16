# Development data

With the stack running:

    cd server && bun run dev:seed

`seed.ts` signs in with the development sign-in and registers fictional cases, uploads their
files and imports them through the same endpoints an officer uses. `sample-data.ts` holds the
made-up content. Running it twice adds nothing. Not part of any production image.
