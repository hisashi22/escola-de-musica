import { useEffect, useState } from 'react';
import { Input, type InputProps } from '../components/Form';
import { centavosParaTexto, textoParaCentavos } from '../lib/formato';

export interface CampoDinheiroProps extends Omit<InputProps, 'value' | 'onChange' | 'inputMode'> {
  valorCents: number | undefined;
  onChangeCents: (cents: number | undefined) => void;
}

/** Campo textual em pt-BR que entrega centavos inteiros ao formulário. Nunca usa ponto flutuante. */
export function CampoDinheiro({
  valorCents,
  onChangeCents,
  ...props
}: CampoDinheiroProps): React.JSX.Element {
  const [texto, setTexto] = useState(valorCents === undefined ? '' : centavosParaTexto(valorCents));
  const [invalido, setInvalido] = useState(false);

  useEffect(() => {
    setTexto(valorCents === undefined ? '' : centavosParaTexto(valorCents));
    setInvalido(false);
  }, [valorCents]);

  return (
    <Input
      {...props}
      value={texto}
      inputMode="numeric"
      placeholder={props.placeholder ?? '0,00'}
      erro={invalido ? 'Informe um valor em reais, como 10,00.' : props.erro}
      onChange={(valor) => {
        setTexto(valor);
        if (valor.trim() === '') {
          setInvalido(false);
          onChangeCents(undefined);
          return;
        }
        const centavos = textoParaCentavos(valor);
        setInvalido(centavos === null);
        onChangeCents(centavos ?? undefined);
      }}
    />
  );
}
