
document.addEventListener("DOMContentLoaded", () => {
  const client = window.supabaseClient;

  const loginForm = document.getElementById("loginForm");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const togglePassword = document.getElementById("togglePassword");
  const loginButton = document.getElementById("loginButton");
  const authMessage = document.getElementById("authMessage");
  const forgotPassword = document.getElementById("forgotPassword");

  function showMessage(message, success = false) {
    authMessage.style.display = "block";
    authMessage.textContent = message;
    authMessage.style.background = success ? "#e7f7ed" : "#fff0ed";
    authMessage.style.color = success ? "#176b3a" : "#a52a1a";
  }

  if (!client) {
    showMessage("La connexion au serveur n'est pas disponible.");
    return;
  }

  togglePassword.addEventListener("click", () => {
    const hidden = passwordInput.type === "password";

    passwordInput.type = hidden ? "text" : "password";
    togglePassword.textContent = hidden ? "Cacher" : "Voir";
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    loginButton.disabled = true;
    loginButton.textContent = "Connexion en cours...";

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      const { data: driver, error: driverError } = await client
        .from("driver_profiles")
        .select("status")
        .eq("user_id", data.user.id)
        .maybeSingle();

      if (driverError) throw driverError;

      if (!driver) {
        await client.auth.signOut();
        throw new Error("Aucun profil livreur n'est associé à ce compte.");
      }

      if (driver.status === "pending") {
        await client.auth.signOut();
        throw new Error(
          "Votre compte est en attente de validation par l'administration."
        );
      }

      if (driver.status === "suspended") {
        await client.auth.signOut();
        throw new Error(
          "Votre compte livreur est suspendu. Contactez l'administration."
        );
      }

      if (driver.status !== "approved") {
        await client.auth.signOut();
        throw new Error("Votre compte n'est pas autorisé à accéder à cet espace.");
      }

      window.location.href = "tableau-de-bord.html";

    } catch (error) {
      showMessage("Connexion impossible : " + error.message);
    } finally {
      loginButton.disabled = false;
      loginButton.textContent = "Se connecter";
    }
  });

  forgotPassword.addEventListener("click", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();

    if (!email) {
      showMessage("Saisissez d'abord votre adresse e-mail.");
      emailInput.focus();
      return;
    }

    try {
      const redirectUrl = new URL(
        "reinitialiser-mot-de-passe.html",
        window.location.href
      ).href;

      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: redirectUrl
      });

      if (error) throw error;

      showMessage(
        "Si cette adresse est enregistrée, un e-mail de récupération va être envoyé.",
        true
      );

    } catch (error) {
      showMessage("Erreur : " + error.message);
    }
  });
});
