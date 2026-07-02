export default class TemplateEngine {
    static render(
        template: string,

        variables: Record<string, unknown>
    ) {
        return template.replace(
            /\{(.*?)\}/g,

            (_, key) => {
                const value = variables[key];

                return value == null ? "" : String(value);
            }
        );
    }
}
