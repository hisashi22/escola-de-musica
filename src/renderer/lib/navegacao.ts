/** Rotas internas da janela Electron. Estado em memória, sem URL e sem react-router. */

import type { Perfil } from '../../shared/tipos';
import type { ItemNavegacao } from '../components/Layout';

export type Tela =
  | 'dashboard'
  | 'alunos'
  | 'professores'
  | 'instrumentos'
  | 'instrumentosEstudo'
  | 'turmas'
  | 'matriculas'
  | 'aulas'
  | 'mensalidades'
  | 'pagamentos'
  | 'produtos'
  | 'emprestimos'
  | 'traducao'
  | 'lembretes'
  | 'configuracoes';

export const TELA_INICIAL: Tela = 'dashboard';

const TODOS: readonly Perfil[] = ['admin', 'professor', 'recepcionista'];
const ADMIN_RECEPCAO: readonly Perfil[] = ['admin', 'recepcionista'];
const ADMIN: readonly Perfil[] = ['admin'];

export const ITENS_NAVEGACAO: readonly ItemNavegacao[] = [
  { id: 'dashboard', rotulo: 'Dashboard', grupo: 'Geral', visivelPara: TODOS },
  { id: 'alunos', rotulo: 'Alunos', grupo: 'Cadastros', visivelPara: TODOS },
  { id: 'professores', rotulo: 'Professores', grupo: 'Cadastros', visivelPara: ADMIN_RECEPCAO },
  {
    id: 'instrumentos',
    rotulo: 'Instrumentos físicos',
    grupo: 'Cadastros',
    visivelPara: ADMIN_RECEPCAO
  },
  {
    id: 'instrumentosEstudo',
    rotulo: 'Instrumentos de estudo',
    grupo: 'Cadastros',
    visivelPara: ADMIN_RECEPCAO
  },
  { id: 'turmas', rotulo: 'Turmas', grupo: 'Ensino', visivelPara: ADMIN_RECEPCAO },
  { id: 'matriculas', rotulo: 'Matrículas', grupo: 'Ensino', visivelPara: TODOS },
  { id: 'aulas', rotulo: 'Aulas', grupo: 'Ensino', visivelPara: TODOS },
  {
    id: 'mensalidades',
    rotulo: 'Mensalidades',
    grupo: 'Financeiro',
    visivelPara: ADMIN_RECEPCAO
  },
  { id: 'pagamentos', rotulo: 'Pagamentos', grupo: 'Financeiro', visivelPara: ADMIN_RECEPCAO },
  { id: 'produtos', rotulo: 'Produtos e cotação', grupo: 'Financeiro', visivelPara: ADMIN_RECEPCAO },
  {
    id: 'emprestimos',
    rotulo: 'Empréstimos',
    grupo: 'Operação',
    visivelPara: ADMIN_RECEPCAO
  },
  { id: 'lembretes', rotulo: 'Lembretes', grupo: 'Operação', visivelPara: ADMIN_RECEPCAO },
  { id: 'traducao', rotulo: 'Tradução', grupo: 'Utilitários', visivelPara: TODOS },
  { id: 'configuracoes', rotulo: 'Configurações / sobre', grupo: 'Utilitários', visivelPara: ADMIN }
];

export function ehTela(valor: string): valor is Tela {
  return ITENS_NAVEGACAO.some((item) => item.id === valor);
}
