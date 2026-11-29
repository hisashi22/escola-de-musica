import { useState } from 'react';
import { Button, Input } from '../components';
import { api } from '../lib/clienteApi';
import { mensagemAmigavel } from '../lib/erros';
import { mascaraCep, somenteDigitos } from '../lib/formato';

export interface CamposEndereco {
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export interface EnderecoFieldsProps {
  valores: CamposEndereco;
  aoAlterar: (campo: keyof CamposEndereco, valor: string) => void;
  erros?: Partial<Record<keyof CamposEndereco, string>>;
}

/** Campos de endereço + consulta ViaCEP. Preenche sem apagar o que já foi digitado. */
export function EnderecoFields({ valores, aoAlterar, erros = {} }: EnderecoFieldsProps): React.JSX.Element {
  const [buscando, setBuscando] = useState(false);
  const [erroCep, setErroCep] = useState<string | undefined>(undefined);

  async function buscar(): Promise<void> {
    const cep = somenteDigitos(valores.cep);
    if (cep.length !== 8) {
      setErroCep('Digite um CEP com 8 números.');
      return;
    }
    setBuscando(true);
    setErroCep(undefined);
    const resposta = await api.cep.consultar({ cep });
    setBuscando(false);
    if (!resposta.ok) {
      setErroCep(mensagemAmigavel(resposta.erro));
      return;
    }
    const endereco = resposta.dados;
    aoAlterar('logradouro', endereco.logradouro);
    aoAlterar('bairro', endereco.bairro);
    aoAlterar('cidade', endereco.cidade);
    aoAlterar('uf', endereco.uf);
    if (endereco.complemento) {
      aoAlterar('complemento', endereco.complemento);
    }
  }

  return (
    <>
      <div className="campoComAcao">
        <Input
          id="aluno-cep"
          label="CEP"
          value={valores.cep}
          onChange={(valor) => aoAlterar('cep', mascaraCep(valor))}
          placeholder="00000-000"
          inputMode="numeric"
          maxLength={9}
          erro={erroCep ?? erros.cep}
          required
        />
        <Button onClick={() => void buscar()} loading={buscando}>
          {buscando ? 'Buscando…' : 'Buscar endereço'}
        </Button>
      </div>
      <Input
        id="aluno-logradouro"
        label="Logradouro"
        value={valores.logradouro}
        onChange={(valor) => aoAlterar('logradouro', valor)}
        erro={erros.logradouro}
        required
      />
      <Input
        id="aluno-numero"
        label="Número"
        value={valores.numero}
        onChange={(valor) => aoAlterar('numero', valor)}
        erro={erros.numero}
        required
      />
      <Input
        id="aluno-complemento"
        label="Complemento"
        value={valores.complemento ?? ''}
        onChange={(valor) => aoAlterar('complemento', valor)}
        erro={erros.complemento}
      />
      <Input
        id="aluno-bairro"
        label="Bairro"
        value={valores.bairro}
        onChange={(valor) => aoAlterar('bairro', valor)}
        erro={erros.bairro}
        required
      />
      <Input
        id="aluno-cidade"
        label="Cidade"
        value={valores.cidade}
        onChange={(valor) => aoAlterar('cidade', valor)}
        erro={erros.cidade}
        required
      />
      <Input
        id="aluno-uf"
        label="UF"
        value={valores.uf}
        onChange={(valor) => aoAlterar('uf', valor.toUpperCase().slice(0, 2))}
        erro={erros.uf}
        maxLength={2}
        required
      />
    </>
  );
}
