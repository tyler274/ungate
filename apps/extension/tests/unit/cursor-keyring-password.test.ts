import { execFile } from 'node:child_process';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CursorKeyringPassword } from '../../src/cursor/cursor-keyring-password';

vi.mock('node:child_process', () => ({ execFile: vi.fn() }));

/** `secret-tool search` stdout, recorded from libsecret 0.20 with gnome-keyring. A locked item has no `secret` line. */
const SECRET_ITEM = (secret: string) =>
	`[/1]\nlabel = Chromium Safe Storage\nsecret = ${secret}\ncreated = 2026-12-26 15:34:10\nmodified = 2026-12-26 15:34:10\n`;
const WALLET = JSON.stringify({ type: 's', data: ['personal-wallet'] });

class KeyringFixture {
	static replies: (string | null)[] = [];

	static install(replies: (string | null)[]): void {
		this.replies = replies;
		vi.mocked(execFile).mockImplementation(((...args: unknown[]) => {
			const callback = args[3] as (error: Error | null, stdout: string) => void;
			const reply = this.replies.shift() ?? null;
			callback(reply === null ? new Error('private stderr') : null, reply ?? '');
		}) as typeof execFile);
	}
}

describe('CursorKeyringPassword', () => {
	beforeEach(() => vi.clearAllMocks());

	it('reads the entry Electron stores under the app name, without asking to unlock the keyring', async () => {
		KeyringFixture.install([SECRET_ITEM('secret'), '']);
		await expect(new CursorKeyringPassword().read()).resolves.toBe('secret');
		expect(vi.mocked(execFile).mock.calls.map(([command, args]) => [command, args])).toEqual([
			['secret-tool', ['search', 'application', 'Cursor']],
			['secret-tool', ['search', 'application', 'cursor']]
		]);
		expect(execFile).toHaveBeenCalledWith(
			'secret-tool',
			expect.any(Array),
			expect.objectContaining({ timeout: 2000, maxBuffer: 4096 }),
			expect.any(Function)
		);
	});

	it('prefers the app name entry and falls back to the lowercase one', async () => {
		KeyringFixture.install([SECRET_ITEM('upper'), SECRET_ITEM('lower')]);
		await expect(new CursorKeyringPassword().read()).resolves.toBe('upper');
		KeyringFixture.install(['', SECRET_ITEM('lower')]);
		await expect(new CursorKeyringPassword().read()).resolves.toBe('lower');
	});

	it('returns nothing for a locked Secret Service entry', async () => {
		KeyringFixture.install(['[/1]\nlabel = Chromium Safe Storage\ncreated = 2026-12-26 15:34:10\n', '', null]);
		await expect(new CursorKeyringPassword().read()).resolves.toBeNull();
	});

	it('does not query a closed KWallet, which would open a password prompt', async () => {
		KeyringFixture.install(['', '', WALLET, '{"type":"b","data":[false]}', 'key\n']);
		await expect(new CursorKeyringPassword().read()).resolves.toBeNull();
		expect(vi.mocked(execFile).mock.calls.map(([command]) => command)).not.toContain('kwallet-query');
	});

	it('uses the configured KWallet rather than assuming its name', async () => {
		KeyringFixture.install([null, null, WALLET, '{"type":"b","data":[true]}', 'key\n']);
		await expect(new CursorKeyringPassword().read()).resolves.toBe('key');
		expect(vi.mocked(execFile).mock.calls[3][1]?.slice(-3)).toEqual(['isOpen', 's', 'personal-wallet']);
		expect(execFile).toHaveBeenLastCalledWith(
			'kwallet-query',
			['-r', 'Chromium Safe Storage', '-f', 'Chromium Keys', 'personal-wallet'],
			expect.any(Object),
			expect.any(Function)
		);
	});

	it.each([null, 'invalid', '{"type":"s","data":["--help"]}', '{"type":"i","data":[123]}'])(
		'fails closed on unavailable or malformed wallet replies',
		async (reply) => {
			KeyringFixture.install([null, null, reply]);
			await expect(new CursorKeyringPassword().read()).resolves.toBeNull();
			expect(execFile).toHaveBeenCalledTimes(3);
		}
	);
});
