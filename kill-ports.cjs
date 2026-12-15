const { execSync } = require('child_process');

console.log('[SRE] Iniciando limpeza automatizada de portas...');

const ports = [3000, 24678];

for (const port of ports) {
  try {
    console.log(`[SRE] Verificando e liberando porta ${port}...`);
    try {
      // Tenta fuser primeiro (nativo em muitos Linux)
      execSync(`fuser -k ${port}/tcp`, { stdio: 'ignore' });
      console.log(`[SRE] Processos na porta ${port} encerrados via fuser.`);
    } catch (e) {
      // Se fuser falhar ou não estiver disponível, tenta lsof + kill
      try {
        const output = execSync(`lsof -t -i:${port}`, { encoding: 'utf8' }).trim();
        const pids = output ? output.split('\n') : [];
        if (pids.length > 0) {
          for (const pid of pids) {
            if (pid) {
              execSync(`kill -9 ${pid}`, { stdio: 'ignore' });
              console.log(`[SRE] PID ${pid} ocupando a porta ${port} foi finalizado.`);
            }
          }
        }
      } catch (err) {
        // Se falhar, tenta com o utilitário kill-port do npx
        try {
          execSync(`npx -y kill-port ${port}`, { stdio: 'ignore' });
          console.log(`[SRE] Processos na porta ${port} encerrados via npx kill-port.`);
        } catch (e3) {
          // Ignora se não houver processos ativos ou se falhar
        }
      }
    }
  } catch (error) {
    console.log(`[SRE] Porta ${port} já limpa ou ignorada:`, error.message);
  }
}

console.log('[SRE] Limpeza automatizada de portas concluída com sucesso.');
