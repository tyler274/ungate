import { CLAUDE_CLI_LATEST_VERSION, CLAUDE_CLI_STABLE_VERSION, CLAUDE_CLI_USER_AGENT_SUFFIX } from '../constants';

import type { ClaudeCliVersionMode } from '../types/settings';

const CUSTOM_VERSION_ERROR = 'Custom Claude Code version must look like 2.1.280';

export class ClaudeCliVersion {
	private static readonly versionPattern = /^\d+\.\d+\.\d+$/;

	public static isVersionString(value: string): boolean {
		return this.versionPattern.test(value.trim());
	}

	public static formatUserAgent(version: string): string {
		const trimmed = version.trim();

		return `claude-cli/${trimmed} ${CLAUDE_CLI_USER_AGENT_SUFFIX}`;
	}

	public static resolve(mode: ClaudeCliVersionMode, customVersion: string | null): string {
		if (mode === 'latest') {
			return CLAUDE_CLI_LATEST_VERSION;
		}

		if (mode === 'custom') {
			const trimmed = customVersion?.trim();

			if (trimmed && this.isVersionString(trimmed)) {
				return trimmed;
			}
		}

		return CLAUDE_CLI_STABLE_VERSION;
	}

	public static validateCustomVersion(value: string): string | null {
		const trimmed = value.trim();

		if (!trimmed || !this.isVersionString(trimmed)) {
			return CUSTOM_VERSION_ERROR;
		}

		return null;
	}

	/** Negative when `left` is older than `right`. Both values are `X.Y.Z`. */
	public static compare(left: string, right: string): number {
		const a = left.split('.').map((part) => Number(part));
		const b = right.split('.').map((part) => Number(part));

		for (let index = 0; index < 3; index++) {
			const delta = (a[index] ?? 0) - (b[index] ?? 0);
			if (delta !== 0) return delta;
		}

		return 0;
	}

	/**
	 * Raises a `claude-cli/<version>` user agent up to `floor` when it is older.
	 * A newer caller, or a user agent that is not Claude Code, is left as sent.
	 */
	public static raiseUserAgent(userAgent: string, floor: string): string {
		const match = /claude-cli\/(\d+\.\d+\.\d+)/.exec(userAgent);
		if (!match || this.compare(match[1], floor) >= 0) return userAgent;

		return userAgent.replace(`claude-cli/${match[1]}`, `claude-cli/${floor}`);
	}
}
