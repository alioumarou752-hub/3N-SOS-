
document.addEventListener("DOMContentLoaded", () => {
  const client = window.supabaseClient;
  const form = document.getElementById("signupForm");

  if (!form) {
  alert("Erreur : formulaire introuvable.");
  return;
  }

  const submitButton = form.querySelector('[type="submit"]');

  function showError(text) {
    alert(text);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
if (!client) {
  alert("La connexion à Supabase n'est pas initialisée. Vérifie config.js et supabase.js.");
  return;
}
    const firstName =
      document.getElementById("firstName")?.value.trim() || "";

    const lastName =
      document.getElementById("lastName")?.value.trim() || "";

    const phone =
      document.getElementById("phone")?.value.trim() || "";

    const email =
      document.getElementById("email")?.value.trim() || "";

    const district =
      document.getElementById("district")?.value.trim() || "";

    const password =
      document.getElementById("password")?.value || "";

    const confirmPassword =
      document.getElementById("confirmPassword")?.value || "";

    const terms = document.getElementById("terms");

    if (
      !firstName ||
      !lastName ||
      !phone ||
      !email ||
      !district ||
      !password ||
      !confirmPassword
    ) {
      showError("Remplis tous les champs obligatoires.");
      return;
    }

    const cleanPhone = phone.replace(/[\s-]/g, "");

    if (!/^\+?[0-9]{8,15}$/.test(cleanPhone)) {
      showError("Entre un numéro de téléphone valide.");
      return;
    }

    if (terms && !terms.checked) {
      showError("Tu dois accepter les conditions d'utilisation.");
      return;
    }

    if (password.length < 8) {
      showError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    if (password !== confirmPassword) {
      showError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Création du compte...";
    }

    try {
      const { data, error } = await client.auth.signUp({
        email: email.toLowerCase(),
        password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            phone: cleanPhone,
            district: district,
            vehicle_type: "Moto",
            role: "driver"
          }
        }
      });

      if (error) {
        console.error("Erreur inscription :", error);

        const errorText = String(error.message || "").toLowerCase();

        if (
          errorText.includes("already registered") ||
          errorText.includes("already exists")
        ) {
          showError("Cette adresse e-mail possède déjà un compte.");
        } else {
          showError("Erreur lors de l'inscription : " + error.message);
        }

        return;
      }

      if (data.session) {
        // Déconnecter le nouveau livreur en attente d'approbation
        try {
          await client.auth.signOut();
        } catch (signOutError) {
          console.error("Erreur de déconnexion :", signOutError);
        }

        alert(
          "Compte créé avec succès ! Ton inscription est en attente de validation par 3N SOS. Tu pourras te connecter après ton approbation."
        );

        window.location.href = "connexion.html";

      } else {
        alert(
          "Compte créé ! Consulte ta boîte e-mail pour confirmer ton adresse. Après confirmation, ton compte devra être approuvé par 3N SOS avant de pouvoir te connecter."
        );
      }

    } catch (error) {
      console.error("Erreur inscription :", error);
      showError("Une erreur est survenue. Vérifie Internet et réessaie.");

    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = "Créer mon compte";
      }
    }
  });
});
