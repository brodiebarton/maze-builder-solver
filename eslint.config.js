import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default [
	{
		ignores: ['dist/**', 'node_modules/**'],
	},
	js.configs.recommended,
	...tseslint.configs.strictTypeChecked.map((config) => ({
		...config,
		files: ['src/**/*.ts', 'tests/**/*.ts', 'vitest.config.ts'],
	})),
	{
		files: ['src/**/*.ts', 'tests/**/*.ts', 'vitest.config.ts'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				tsconfigRootDir: import.meta.dirname,
			},
		},
		rules: {
			'@typescript-eslint/no-explicit-any': 'error',
			'@typescript-eslint/consistent-type-imports': 'error',
		},
	},
	{
		files: ['src/**/*.ts'],
		languageOptions: {
			globals: globals.browser,
		},
	},
	{
		files: ['tests/**/*.ts', 'vitest.config.ts'],
		languageOptions: {
			globals: globals.node,
		},
	},
	{
		files: ['eslint.config.js'],
		...tseslint.configs.disableTypeChecked,
		languageOptions: {
			globals: globals.node,
		},
	},
];
