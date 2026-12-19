# Durable Agent 

An agent that is connected to a workspace and can interact through chat. 

## Prerequisites

Create a Cloudflare account: 

https://dash.cloudflare.com/sign-up

Node.js 22.19 or later


## Installation

Install the required dependencies:

```bash
git clone https://github.com/sansha521/durable-agent.git
cd durable-agent
npm install
```

## Usage

Generate types for the `Env` interface: 

```bash
npx wrangler types
```

Start the dev server and run the agent locally:

```bash
npx wrangler dev
```

## Example

In a new terminal, send the agent called `demo` a prompt: 

```bash
curl -X POST http://localhost:8787/agents/assistant/demo \
  -d "What is the capital of France?"
```

```bash
{ "status": "done", "text": "Paris" }
```

Read the transcript:

```bash
curl http://localhost:8787/agents/assistant/demo
```

Now, use the `Workspace` where files are stored in the Object's SQLite database. 

Ask the agent:

```bash
curl -X POST http://localhost:8787/agents/assistant/demo \
  -d "Write instructions on how to bake sourdough to INSTRUCTIONS.md, then list the files."
```

## Connect to WebSocket


Install the module:

```bash
npm install -g wscat
```

Connect:

```bash
npx wscat -c ws://localhost:8787/agents/assistant/demo
```

And type a prompt:

```bash
Connected (press CTRL+C to quit)
< {"type":"cf_agent_identity","name":"demo","agent":"assistant"}
> What is in INSTRUCTIONS.md?
< ...
```
