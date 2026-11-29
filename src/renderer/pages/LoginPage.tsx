import { Button, Card, Input } from '../components';
import { useForm } from '../hooks/useForm';
import { useSessao } from '../hooks/useSessao';
import { api } from '../lib/clienteApi';
import styles from './LoginPage.module.css';

interface ValoresLogin {
  email: string;
  senha: string;
}

const VALORES_INICIAIS: ValoresLogin = { email: '', senha: '' };

export function LoginPage(): React.JSX.Element {
  const { definirUsuario } = useSessao();

  const form = useForm<ValoresLogin>(
    VALORES_INICIAIS,
    (valores) => api.auth.login(valores),
    {
      validarCliente: (valores) => {
        const erros: Partial<Record<keyof ValoresLogin, string>> = {};
        if (valores.email.trim() === '') {
          erros.email = 'Informe seu e-mail.';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valores.email)) {
          erros.email = 'Informe um e-mail válido.';
        }
        if (valores.senha === '') {
          erros.senha = 'Informe sua senha.';
        }
        return erros;
      }
    }
  );

  async function enviar(): Promise<void> {
    const sucesso = await form.enviar();
    if (!sucesso) {
      form.alterar('senha', '');
      return;
    }
    const resposta = await api.auth.sessao();
    if (resposta.ok && resposta.dados) {
      definirUsuario(resposta.dados);
    }
  }

  return (
    <main className={styles.fundo}>
      <form
        className={styles.cartao}
        onSubmit={(evento) => {
          evento.preventDefault();
          void enviar();
        }}
      >
        <Card>
          <div className={styles.cabecalho}>
            <span className={styles.nota} aria-hidden="true">
              ♪
            </span>
            <div>
              <h1>Escola de Música</h1>
              <p>Entre com seu usuário para continuar.</p>
            </div>
          </div>

          <Input
            id="login-email"
            label="E-mail"
            type="email"
            autoComplete="username"
            value={form.valores.email}
            onChange={(valor) => form.alterar('email', valor)}
            erro={form.erros.email}
            required
          />
          <Input
            id="login-senha"
            label="Senha"
            type="password"
            autoComplete="current-password"
            value={form.valores.senha}
            onChange={(valor) => form.alterar('senha', valor)}
            erro={form.erros.senha}
            required
          />

          {form.erroGeral ? (
            <p className={styles.erroGeral} role="alert">
              {form.erroGeral}
            </p>
          ) : null}

          <Button type="submit" variant="primario" loading={form.enviando}>
            Entrar
          </Button>
          <p className={styles.rodape}>
            Suas credenciais ficam apenas nesta sessão. Nada é salvo neste computador.
          </p>
        </Card>
      </form>
    </main>
  );
}
