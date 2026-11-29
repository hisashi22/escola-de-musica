import type { ReactNode } from 'react';
import styles from './Form.module.css';

function classes(...nomes: Array<string | undefined | false>): string {
  return nomes.filter((nome): nome is string => Boolean(nome)).join(' ');
}

export interface ButtonProps {
  children: ReactNode;
  variant?: 'primario' | 'secundario' | 'perigo' | 'fantasma';
  size?: 'sm' | 'md';
  disabled?: boolean;
  loading?: boolean;
  type?: 'button' | 'submit';
  onClick?: () => void;
  ariaLabel?: string;
}

export function Button({
  children,
  variant = 'secundario',
  size = 'md',
  disabled = false,
  loading = false,
  type = 'button',
  onClick,
  ariaLabel
}: ButtonProps): React.JSX.Element {
  return (
    <button
      type={type}
      className={classes(styles.botao, styles[variant], styles[size])}
      disabled={disabled || loading}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-busy={loading || undefined}
    >
      {loading ? <span className={styles.spinner} aria-hidden="true" /> : null}
      <span>{children}</span>
    </button>
  );
}

export interface CampoBaseProps {
  id: string;
  label: string;
  value: string;
  onChange: (valor: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  erro?: string;
  ajuda?: string;
  autoComplete?: string;
}

export interface InputProps extends CampoBaseProps {
  type?: 'text' | 'email' | 'password' | 'date' | 'time' | 'month' | 'number';
  inputMode?: 'text' | 'numeric' | 'tel' | 'email';
  maxLength?: number;
}

function descricaoDoCampo(id: string, erro?: string, ajuda?: string): string | undefined {
  const ids = [ajuda ? `${id}-ajuda` : undefined, erro ? `${id}-erro` : undefined].filter(
    (valor): valor is string => Boolean(valor)
  );
  return ids.length > 0 ? ids.join(' ') : undefined;
}

export function Input({
  id,
  label,
  value,
  onChange,
  onBlur,
  placeholder,
  disabled,
  required,
  erro,
  ajuda,
  autoComplete,
  type = 'text',
  inputMode,
  maxLength
}: InputProps): React.JSX.Element {
  return (
    <div className={styles.campo}>
      <label htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={(evento) => onChange(evento.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        aria-invalid={Boolean(erro)}
        aria-describedby={descricaoDoCampo(id, erro, ajuda)}
        autoComplete={autoComplete}
        inputMode={inputMode}
        maxLength={maxLength}
        className={classes(styles.controle, erro && styles.comErro)}
      />
      {ajuda ? (
        <p id={`${id}-ajuda`} className={styles.ajuda}>
          {ajuda}
        </p>
      ) : null}
      {erro ? (
        <p id={`${id}-erro`} className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
}

export interface Opcao<T extends string = string> {
  value: T;
  label: string;
}

export interface SelectProps extends Omit<CampoBaseProps, 'value'> {
  value: string;
  opcoes: readonly Opcao[];
  opcaoVazia?: string;
}

export function Select({
  id,
  label,
  value,
  onChange,
  onBlur,
  disabled,
  required,
  erro,
  ajuda,
  opcoes,
  opcaoVazia = 'Selecione…'
}: SelectProps): React.JSX.Element {
  return (
    <div className={styles.campo}>
      <label htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <select
        id={id}
        name={id}
        value={value}
        onChange={(evento) => onChange(evento.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        required={required}
        aria-invalid={Boolean(erro)}
        aria-describedby={descricaoDoCampo(id, erro, ajuda)}
        className={classes(styles.controle, styles.selecao, erro && styles.comErro)}
      >
        <option value="">{opcaoVazia}</option>
        {opcoes.map((opcao) => (
          <option key={opcao.value} value={opcao.value}>
            {opcao.label}
          </option>
        ))}
      </select>
      {ajuda ? (
        <p id={`${id}-ajuda`} className={styles.ajuda}>
          {ajuda}
        </p>
      ) : null}
      {erro ? (
        <p id={`${id}-erro`} className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
}

export interface TextareaProps extends CampoBaseProps {
  linhas?: number;
}

export function Textarea({
  id,
  label,
  value,
  onChange,
  onBlur,
  placeholder,
  disabled,
  required,
  erro,
  ajuda,
  linhas = 4
}: TextareaProps): React.JSX.Element {
  return (
    <div className={styles.campo}>
      <label htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <textarea
        id={id}
        name={id}
        value={value}
        onChange={(evento) => onChange(evento.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        rows={linhas}
        aria-invalid={Boolean(erro)}
        aria-describedby={descricaoDoCampo(id, erro, ajuda)}
        className={classes(styles.controle, styles.textarea, erro && styles.comErro)}
      />
      {ajuda ? (
        <p id={`${id}-ajuda`} className={styles.ajuda}>
          {ajuda}
        </p>
      ) : null}
      {erro ? (
        <p id={`${id}-erro`} className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
}

export interface CheckboxProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (valor: boolean) => void;
  descricao?: string;
  erro?: string;
}

export function Checkbox({
  id,
  label,
  checked,
  onChange,
  descricao,
  erro
}: CheckboxProps): React.JSX.Element {
  return (
    <div className={styles.campo}>
      <div className={styles.checkboxLinha}>
        <input
          id={id}
          name={id}
          type="checkbox"
          checked={checked}
          onChange={(evento) => onChange(evento.target.checked)}
          aria-invalid={Boolean(erro)}
          aria-describedby={descricao ? `${id}-descricao` : undefined}
        />
        <label htmlFor={id}>{label}</label>
      </div>
      {descricao ? (
        <p id={`${id}-descricao`} className={styles.ajuda}>
          {descricao}
        </p>
      ) : null}
      {erro ? (
        <p className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
    </div>
  );
}

export interface FormFieldProps {
  id: string;
  label: string;
  erro?: string;
  ajuda?: string;
  children: ReactNode;
}

export function FormField({ id, label, erro, ajuda, children }: FormFieldProps): React.JSX.Element {
  return (
    <fieldset className={styles.fieldset}>
      <legend>{label}</legend>
      {ajuda ? <p className={styles.ajuda}>{ajuda}</p> : null}
      {children}
      {erro ? (
        <p id={`${id}-erro`} className={styles.erro} role="alert">
          {erro}
        </p>
      ) : null}
    </fieldset>
  );
}
