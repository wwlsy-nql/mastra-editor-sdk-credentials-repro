# Mastra Editor instruction enhancement with an SDK model

On Mastra 1.83.0, an agent using `createOpenAI({ apiKey })` can generate a response with `OPENAI_API_KEY` unset. Calling the Editor’s instruction enhancement endpoint for the same agent returns HTTP 400 before the provider receives a request.

## Run

```sh
git clone https://github.com/wwlsy-nql/mastra-editor-sdk-credentials-repro.git
cd mastra-editor-sdk-credentials-repro
npm ci --ignore-scripts
npm run repro
```

The script uses Mastra’s Hono adapter in-process and sends all model requests to a mock transport. Both credential strings are fixtures. The mock checks which credential the SDK sends.

## Results on 1.83.0

| Operation | `OPENAI_API_KEY` | Result | Mock provider calls |
| --- | --- | --- | ---: |
| `agent.generate()` | Unset | Success | 1 |
| `POST /api/agents/demo/instructions/enhance` | Unset | HTTP 400, “No model with a configured API key found.” | 0 |
| Same POST, same agent | Set to a different fixture | HTTP 200 with `new_prompt` and `explanation` | 1 |

The Editor should be able to use the credential supplied to the SDK model just as ordinary generation does. In both successful calls the mock receives the SDK-supplied credential. The script exits successfully when all three observed outcomes match.

## Environment

Tested on macOS 27.2 arm64 with Node.js 22.23.5 and npm 10.9.9. The lockfile pins `@mastra/core` and `@mastra/server` to 1.83.0, `@mastra/hono` to 1.7.25, and `@ai-sdk/openai` to 3.0.105.
