interface TemplateUser {
    displayName?: string;
    username?: string;
    avatar?: string;
}

interface TemplateVariables extends Record<string, unknown> {
    user?: TemplateUser | null;
}

export default class TemplateEngine {
    static render(template: string, variables: TemplateVariables) {
        const resolvedVariables: Record<string, unknown> = {
            ...variables,

            user: variables.user?.displayName
        };

        return template.replace(/\{(.*?)\}/g, (_, key: string) => {
            const value = resolvedVariables[key.trim()];

            return value == null ? "" : String(value);
        });
    }
}
