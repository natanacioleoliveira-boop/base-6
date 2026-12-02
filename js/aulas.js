// ==========================================
// BASE 6 — SISTEMA DE VIDEOAULAS
// ==========================================


// ==========================================
// 1. ELEMENTOS DO HTML
// ==========================================

const video = document.getElementById("video-aula-01");

const botaoConcluir = document.getElementById("aula-concluir");

const barraProgresso = document.getElementById("aula-progresso");

const porcentagem = document.getElementById("aula-porcentagem");

const contagem = document.getElementById("aula-contagem");

const mensagem = document.getElementById("aula-mensagem");

const duracao = document.getElementById("aula-duracao");

const erroVideo = document.getElementById("aula-erro-video");

const notaProgresso = document.querySelector(".aula-nota-progresso");


// ==========================================
// 2. PROGRESSO DA AULA
// ==========================================

const CHAVE_PROGRESSO = "base6_aula_01_concluida";

let aulaConcluida = false;


// RECUPERAR PROGRESSO SALVO

try {

    aulaConcluida =
        localStorage.getItem(CHAVE_PROGRESSO) === "true";

} catch (erro) {

    console.warn(
        "Não foi possível recuperar o progresso.",
        erro
    );

    notaProgresso.textContent =
        "Seu progresso será mantido enquanto esta página estiver aberta.";

}


// ==========================================
// 3. ATUALIZAR INTERFACE
// ==========================================

function atualizarProgresso() {

    const progresso = aulaConcluida ? 100 : 0;

    barraProgresso.value = progresso;

    barraProgresso.textContent = progresso + "%";

    porcentagem.textContent = progresso + "%";

    contagem.textContent = aulaConcluida

        ? "1 de 1 aula concluída"

        : "0 de 1 aula concluída";


    // ATUALIZAR BOTÃO

    botaoConcluir.textContent = aulaConcluida

        ? "✓ Aula concluída — desmarcar"

        : "Marcar aula como concluída";


    botaoConcluir.classList.toggle(
        "aula-concluida",
        aulaConcluida
    );

}


// ==========================================
// 4. SALVAR PROGRESSO NO NAVEGADOR
// ==========================================

function salvarProgresso() {

    try {

        localStorage.setItem(
            CHAVE_PROGRESSO,
            String(aulaConcluida)
        );

        notaProgresso.textContent =
            "Seu progresso fica neste navegador.";

    } catch (erro) {

        console.warn(
            "Não foi possível salvar o progresso.",
            erro
        );

        notaProgresso.textContent =
            "Seu progresso será mantido enquanto esta página estiver aberta.";

    }

}


// ==========================================
// 5. MARCAR OU DESMARCAR AULA
// ==========================================

let temporizadorMensagem;

function mostrarMensagem(texto) {

    clearTimeout(temporizadorMensagem);

    mensagem.textContent = texto;

    temporizadorMensagem = setTimeout(() => {

        mensagem.textContent = "";

    }, 4000);

}


botaoConcluir.addEventListener("click", function () {

    aulaConcluida = !aulaConcluida;

    salvarProgresso();

    atualizarProgresso();

    mostrarMensagem(

        aulaConcluida

            ? "Parabéns! Você concluiu esta aula."

            : "Aula desmarcada."

    );

});


// ==========================================
// 6. FINALIZAÇÃO DO VÍDEO
// ==========================================

video.addEventListener("ended", function () {

    if (aulaConcluida) return;

    mostrarMensagem(
        "Terminou de assistir? Marque sua aula como concluída."
    );

});


// ==========================================
// 7. DURAÇÃO REAL DO VÍDEO
// ==========================================

function atualizarDuracao() {

    if (!Number.isFinite(video.duration)) return;

    const totalSegundos = Math.round(video.duration);

    const minutos = Math.floor(totalSegundos / 60);

    const segundos = totalSegundos % 60;

    duracao.textContent =
        `${minutos}min ${String(segundos).padStart(2, "0")}s`;

}


video.addEventListener(
    "loadedmetadata",
    atualizarDuracao
);

if (video.readyState >= 1) {

    atualizarDuracao();

}


// ==========================================
// 8. TRATAMENTO DE ERROS DO PLAYER
// ==========================================

function mostrarErroVideo() {

    erroVideo.textContent =
        "Não foi possível reproduzir o vídeo. Confira sua conexão e recarregue a página.";

    erroVideo.hidden = false;

}

video.addEventListener(
    "error",
    mostrarErroVideo
);

video.querySelectorAll("source").forEach(fonte => {

    fonte.addEventListener(
        "error",
        mostrarErroVideo
    );

});

video.addEventListener("canplay", function () {

    erroVideo.hidden = true;

    erroVideo.textContent = "";

});

if (video.error) {

    mostrarErroVideo();

}


// ==========================================
// 9. INICIALIZAÇÃO
// ==========================================

atualizarProgresso();

botaoConcluir.hidden = false;