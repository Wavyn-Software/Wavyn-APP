import { AlertVariable } from "@/shared/alerts/AlertVariable";

interface Props {
    variables: AlertVariable[];
}

export default function VariablesList({ variables }: Readonly<Props>) {
    return (
        <ul>
            {variables.map(variable => (
                <li key={variable.name}>
                    <code>
                        {"{"}
                        {variable.name}
                        {"}"}
                    </code>

                    {" - "}

                    {variable.description}
                </li>
            ))}
        </ul>
    );
}
