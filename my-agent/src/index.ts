/**
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Bind resources to your worker in `wrangler.jsonc`. After adding bindings, a type definition for the
 * `Env` object can be regenerated with `npm run cf-typegen`.
 */

import { DurableObject } from "cloudflare:workers";
import { createModels } from "@earendil-works/pi-ai/models";
import { createRegistry, Harness } from "@earendil-works/pi-durable";
import { PiHarness } from "agents/harness/pi";
import { Lifecycle } from "agents/lifecycle";
import { createAI } from "agents/models/pi-ai";
import { routeAgentRequest } from "agents/routing";
import { Workspace } from "@cloudflare/computer";
import { createPiTools } from "@cloudflare/computer/tools/pi-ai";
import { WebSockets } from "agents/websockets";


export class Assistant extends DurableObject<Env> {
	// Workers AI models, through the AI binding
	readonly ai = createAI({ binding: this.env.AI });
	// Pi's tools and prompt sections. Create one per object.
	readonly registry = createRegistry();

    // A durable filesystem in the object's SQLite db
    readonly workspace = new Workspace({ storage: this.ctx.storage });

	// The harness: the Pi agent loop, stored in this object's database
	readonly harness = new PiHarness({
		harness: ({ storage, context, onWake }) => {
            const { tools, execute } = createPiTools({ workspace: this.workspace });
			this.registry.install({
			    name: "workspace",
			    tools: tools.map((tool) => ({
			        ...tool,
			        async execute(args, api, ctx) {
			            const { content, isError } = await execute(
			                { id: api.callId, name: tool.name, arguments: args },
			                { abortSignal: ctx.abortSignal },
			            );
			            return { output: content, isError };
			        },
			    })),
			});
			const models = createModels();
			models.setProvider(this.ai.provider);
			return Harness.open(
				storage,
				{ models, registry: this.registry, onWake },
				context,
			);
		},
		defaults: { model: this.ai("@cf/zai-org/glm-4.7-flash") },
	});

	// Clients send prompts and get replies over WebSockets
	readonly webSockets = new WebSockets({
	    handlers: {
	        onMessage: async (connection, message) => {
	            const { text } = await this.harness.prompt(String(message));
	            connection.send(text ?? "");
	        },
	    },
    });

	// The Lifecycle starts the harness inside the Durable Object
	readonly lifecycle = Lifecycle.install(this)
	    .use(this.harness)
	    .use(this.webSockets);
	    
    async onRequest(request: Request): Promise<Response> {
            if (request.method !== "POST") {
                    return Response.json(await this.harness.messages());
            }
            const { status, text } = await this.harness.prompt(await request.text());
    return Response.json({ status, text });
    }
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		return (
			(await routeAgentRequest(request, env)) ??
			new Response("Not found", { status: 404 })
		);
	},
} satisfies ExportedHandler<Env>;

