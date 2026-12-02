import { supabase } from "./supabase.js";
import { avisarB6 } from "./modais.js";

// ==========================================
// FORMULÁRIO DE LOGIN — BASE 6
// ==========================================

const formulario = document.querySelector("#formulario-login");

formulario.addEventListener("submit", async function (event) {

    event.preventDefault();

    const email = document.querySelector(
        "#login-identificador"
    ).value.trim();

    const senha = document.querySelector(
        "#login-senha"
    ).value;


    // VALIDAR CAMPOS

    if (!email || !senha) {

        avisarB6("Preencha todos os campos.");

        return;

    }


    // REALIZAR LOGIN

    const botao = formulario.querySelector(
        'button[type="submit"]'
    );

    botao.disabled = true;

    const { data, error } = await supabase.auth.signInWithPassword({

        email: email,

        password: senha

    });

    botao.disabled = false;


    // VERIFICAR ERROS

    if (error) {

        console.error(error);

        avisarB6(
            "Não foi possível entrar. Confira seu e-mail e senha."
        );

        return;

    }


    // REDIRECIONAR USUÁRIO

    if (data.user) {

        window.location.href = "minha-area.html";

    }

});