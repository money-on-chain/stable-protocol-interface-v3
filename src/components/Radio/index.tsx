import {
    type ChangeEvent,
    createContext,
    type HTMLAttributes,
    type ReactElement,
    useContext,
    useId,
    useState,
} from "react";

import ChoiceInput, { type ChoiceInputProps } from "../ChoiceInput";

export type RadioChangeEvent = ChangeEvent<HTMLInputElement>;
export interface RadioProps extends Omit<ChoiceInputProps, "type" | "value"> {
    value?: string;
}
export interface RadioGroupProps
    extends Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue"> {
    value?: string;
    defaultValue?: string;
    name?: string;
    disabled?: boolean;
    onChange?: (event: RadioChangeEvent) => void;
}

interface GroupContext {
    value?: string;
    name: string;
    disabled: boolean;
    onChange: (event: RadioChangeEvent) => void;
}
const RadioContext = createContext<GroupContext | null>(null);

function RadioGroup({
    value,
    defaultValue,
    name,
    disabled = false,
    onChange,
    children,
    ...props
}: RadioGroupProps): ReactElement {
    const generatedName = useId();
    const [internalValue, setInternalValue] = useState(defaultValue);
    return (
        <RadioContext.Provider
            value={{
                value: value ?? internalValue,
                name: name ?? generatedName,
                disabled,
                onChange: (event) => {
                    if (disabled) return;
                    if (value === undefined)
                        setInternalValue(event.target.value);
                    onChange?.(event);
                },
            }}
        >
            <div {...props} role="radiogroup">
                {children}
            </div>
        </RadioContext.Provider>
    );
}

function Radio({
    value,
    checked,
    disabled = false,
    name,
    onChange,
    ...props
}: RadioProps): ReactElement {
    const group = useContext(RadioContext);
    const isDisabled = disabled || !!group?.disabled;
    return (
        <ChoiceInput
            {...props}
            type="radio"
            value={value}
            name={group?.name ?? name}
            checked={group ? group.value === value : checked}
            disabled={isDisabled}
            onChange={(event) => {
                if (isDisabled) return;
                onChange?.(event);
                group?.onChange(event);
            }}
        />
    );
}

export default Object.assign(Radio, { Group: RadioGroup });
