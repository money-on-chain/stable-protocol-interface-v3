import type { ChangeEvent, ReactElement } from "react";

import ChoiceInput, { type ChoiceInputProps } from "../ChoiceInput";

export type CheckboxChangeEvent = ChangeEvent<HTMLInputElement>;
export type CheckboxProps = Omit<ChoiceInputProps, "type">;

export default function Checkbox(props: CheckboxProps): ReactElement {
    return <ChoiceInput {...props} type="checkbox" />;
}
