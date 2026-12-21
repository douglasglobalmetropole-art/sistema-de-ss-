const fs = require('fs');
const path = require('path');

process.chdir(path.resolve(__dirname, '..'));

function exigir(condicao, mensagem) {
    if (!condicao) {
        console.error('BLOQUEADO: ' + mensagem);
        process.exit(1);
    }
}

const arquivos = [
    'server.js',
    'cgm-lote3.cjs',
    'cp-pesquisa-v6.js',
    'public/index.html',
    'views/saniflow/home.html',
    'views/saniflow/login.html',
    'public/cgm-home-v24.js',
    'public/home-cache-stitch.js',
    'public/siscom-baixa-layout.js',
    'views/cgm-operacional/materiais.html',
    'views/cgm-operacional/equipes.html',
    'siscom-medicao-escrita-v560.cjs',
    'siscom-medicao-lote-v530.cjs',
    'vercel.json'
];

for (const arquivo of arquivos) {
    exigir(
        fs.existsSync(arquivo) &&
        fs.statSync(arquivo).size > 0,
        'Arquivo obrigatorio ausente: ' + arquivo
    );
}

const server = fs.readFileSync(
    'server.js', 'utf8'
).toUpperCase();

const home = fs.readFileSync(
    'views/saniflow/home.html', 'utf8'
).toUpperCase();

for (const d of [
    'ODVV','ODCV','ODLS','ODVT',
    'ODLN','ODNO','ODCN'
]) {
    exigir(
        server.includes(d),
        'Divisao ausente no servidor: ' + d
    );

    exigir(
        home.replace(/O-D/g,'OD').includes(d),
        'Divisao ausente na home: ' + d
    );
}

const config = JSON.parse(
    fs.readFileSync('vercel.json','utf8')
);

exigir(
    config.git?.deploymentEnabled?.main === false,
    'Deploy automatico nao autorizado'
);

console.log('APROVADO: integridade estrutural Saniflow.');
