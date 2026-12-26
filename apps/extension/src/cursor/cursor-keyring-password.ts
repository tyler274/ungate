import { execFile } from 'node:child_process';

/**
 * Reads Cursor's `safeStorage` password from the desktop keyring. Runs in the background, so it must
 * never open an unlock prompt: a locked keyring reads as no password.
 */
export class CursorKeyringPassword {
	async read(): Promise<string | null> {
		const password = await this.readSecretService();

		return password ?? this.readKWallet();
	}

	/**
	 * Electron stores the entry under the app name, `name` in Cursor's package.json, and the match is
	 * case-sensitive. The lowercase name is a fallback for builds that are named differently.
	 */
	private async readSecretService(): Promise<string | null> {
		const [appName, lowercase] = await Promise.all([this.searchSecret('Cursor'), this.searchSecret('cursor')]);

		return appName ?? lowercase;
	}

	/** `search` without `--unlock` omits the secret of a locked item; `lookup` would prompt for the keyring password. */
	private async searchSecret(application: string): Promise<string | null> {
		const output = await this.run('secret-tool', ['search', 'application', application]);

		return output?.match(/^secret = (.+)$/m)?.[1] ?? null;
	}

	private async readKWallet(): Promise<string | null> {
		const wallet = await this.callKWallet(['networkWallet']);
		if (typeof wallet !== 'string' || !wallet || wallet.startsWith('-')) return null;
		// `kwallet-query` prompts for the password of a closed wallet.
		const isOpen = await this.callKWallet(['isOpen', 's', wallet]);
		if (isOpen !== true) return null;

		// Electron keeps Chromium's names for the KWallet folder and entry.
		return this.run('kwallet-query', ['-r', 'Chromium Safe Storage', '-f', 'Chromium Keys', wallet]);
	}

	/** Calls a KWallet 6 D-Bus method and returns its unvalidated value, or null when the call fails. */
	private async callKWallet(call: string[]): Promise<unknown> {
		const output = await this.run('busctl', [
			'--user',
			'--timeout=2',
			'--json=short',
			'call',
			'org.kde.kwalletd6',
			'/modules/kwalletd6',
			'org.kde.KWallet',
			...call
		]);
		if (!output) return null;
		try {
			const reply = JSON.parse(output) as { data?: unknown };

			return Array.isArray(reply.data) ? reply.data[0] : null;
		} catch {
			return null;
		}
	}

	private run(command: string, args: string[]): Promise<string | null> {
		return new Promise((resolve) => {
			execFile(command, args, { timeout: 2_000, maxBuffer: 4_096, encoding: 'utf8' }, (error, stdout) => {
				resolve(error ? null : stdout.replace(/\r?\n$/, '') || null);
			});
		});
	}
}
