/**
 * ChatGPT rejects a Codex request whose client identity is missing or older than the model's
 * `minimal_client_version`, and that rejection is what callers see as a rate limit.
 *
 * `version` is the current stable Codex CLI (openai/codex rust-v0.178.0, npm `@openai/codex`).
 * GPT-6.3 Astra requires 0.177.0; GPT-6 Astra requires 0.153.0. A caller that already sends a
 * newer identity keeps it. Originator stays the caller's when they sent one.
 */
export class CodexClientIdentity {
	public static readonly version = '0.178.0';
	public static readonly originator = 'codex_cli_rs';
	public static readonly beta = 'responses=experimental';

	public static apply(callerHeaders: Record<string, string>): Record<string, string> {
		const headers: Record<string, string> = { ...callerHeaders };
		const originator = headers.originator?.trim() || CodexClientIdentity.originator;
		headers.originator = originator;

		const version = CodexClientIdentity.atLeast(headers.version, CodexClientIdentity.version);
		headers.version = version;

		const userAgent = headers['user-agent']?.trim();
		headers['user-agent'] = userAgent
			? CodexClientIdentity.raiseUserAgent(userAgent, originator, version)
			: `${originator}/${version}`;

		if (!headers['openai-beta']?.trim()) {
			headers['openai-beta'] = CodexClientIdentity.beta;
		}

		return headers;
	}

	private static atLeast(value: string | undefined, floor: string): string {
		const requested = CodexClientIdentity.parse(value);
		const minimum = CodexClientIdentity.parse(floor);
		if (!requested || !minimum || CodexClientIdentity.older(requested, minimum)) return floor;

		return value!.trim();
	}

	private static raiseUserAgent(userAgent: string, originator: string, version: string): string {
		const match = /^([A-Za-z0-9_]+)\/(\d+\.\d+\.\d+)/.exec(userAgent);
		if (!match) return `${originator}/${version}`;
		const found = CodexClientIdentity.parse(match[2]);
		const target = CodexClientIdentity.parse(version);
		if (!found || !target || !CodexClientIdentity.older(found, target)) return userAgent;

		return userAgent.replace(`${match[1]}/${match[2]}`, `${match[1]}/${version}`);
	}

	private static parse(value: string | undefined): [number, number, number] | null {
		const match = /^(\d+)\.(\d+)\.(\d+)/.exec(value?.trim() ?? '');
		if (!match) return null;

		return [Number(match[1]), Number(match[2]), Number(match[3])];
	}

	private static older(left: [number, number, number], right: [number, number, number]): boolean {
		for (let index = 0; index < 3; index++) {
			if (left[index] !== right[index]) return left[index] < right[index];
		}

		return false;
	}
}
