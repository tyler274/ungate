import { describe, expect, it } from 'vitest';

import { CodexClientIdentity } from 'src/proxy/codex-client-identity';

describe('CodexClientIdentity', () => {
	it('fills the current Codex CLI identity when the caller sends none', () => {
		expect(CodexClientIdentity.apply({})).toEqual({
			originator: 'codex_cli_rs',
			version: '0.178.0',
			'user-agent': 'codex_cli_rs/0.178.0',
			'openai-beta': 'responses=experimental'
		});
	});

	it('raises an older caller to the current identity and keeps a newer one', () => {
		expect(
			CodexClientIdentity.apply({
				originator: 'codex_cli_rs',
				version: '0.157.0',
				'user-agent': 'codex_cli_rs/0.157.0 (linux x86_64)'
			})
		).toMatchObject({
			originator: 'codex_cli_rs',
			version: '0.178.0',
			'user-agent': 'codex_cli_rs/0.178.0 (linux x86_64)'
		});

		expect(
			CodexClientIdentity.apply({
				originator: 'codex_cli_rs',
				version: '0.179.0',
				'user-agent': 'codex_cli_rs/0.179.0',
				'openai-beta': 'responses=experimental'
			})
		).toMatchObject({
			version: '0.179.0',
			'user-agent': 'codex_cli_rs/0.179.0'
		});

		expect(CodexClientIdentity.apply({ originator: 'codex_exec', 'user-agent': 'lightMyRequest' })['user-agent']).toBe(
			'codex_exec/0.178.0'
		);
	});
});
