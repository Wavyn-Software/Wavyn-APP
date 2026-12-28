import tsPlugin from "@typescript-eslint/eslint-plugin";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";

// El formato es el de Biome y Prettier: ESLint solo revisa el código.
export default defineConfig([
    ...tsPlugin.configs["flat/recommended"],
    reactHooks.configs.flat["recommended-latest"],

    globalIgnores([".github/**", ".react-router/**", "build/**", "desktop/**", "dist/**", "release/**", "node_modules/**"]),

    {
        languageOptions: {
            globals: {
                ...globals.browser,
                ...globals.node
            }
        },

        rules: {
            "@typescript-eslint/no-unused-vars": ["error", { ignoreRestSiblings: true, varsIgnorePattern: "^_" }]
        }
    }
]);
