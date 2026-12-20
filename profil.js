
document.addEventListener("DOMContentLoaded", async () => {
  const client = window.supabaseClient;

  // Éléments de la page
  const form = document.getElementById("profileForm");
  const message = document.getElementById("profileMessage");
  const saveButton = document.getElementById("saveProfileBtn");
  const logoutButton = document.getElementById("logoutBtn");

  const firstName = document.getElementById("firstName");
  const lastName = document.getElementById("lastName");
  const phone = document.getElementById("phone");
  const email = document.getElementById("email");
  const district = document.getElementById("district");
  const vehicle = document.getElementById("vehicle");

  const profileName = document.getElementById("profileName");
  const statusElement = document.getElementById("driverStatus");

  // Affichage des messages
  function showMessage(text, success = false) {
    if (!message) {
      alert(text);
      return;
    }

    message.textContent = text;
    message.style.display = "block";
    message.style.color = success ? "#15803d" : "#dc2626";
    message.style.background = success ? "#e5f3ed" : "#fde9e7";
  }

  // Vérification du client Supabase
  if (!client) {
    showMessage("Connexion au serveur impossible.");
    return;
  }

  try {
    // Vérification de la connexion
    const { data: authData, error: authError } =
      await client.auth.getUser();

    if (authError || !authData.user) {
      window.location.href = "connexion.html";
      return;
    }

    const user = authData.user;

    // Récupération du profil personnel
    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("first_name, last_name, phone")
      .eq("id", user.id)
      .maybeSingle();

    // Récupération du profil livreur
    const { data: driver, error: driverError } = await client
      .from("driver_profiles")
      .select("district, vehicle_type, status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError || driverError || !profile || !driver) {
      console.error(profileError || driverError);
      showMessage("Impossible de charger ton profil.");
      return;
    }

    // Affichage des informations
    if (firstName) firstName.value = profile.first_name || "";
    if (lastName) lastName.value = profile.last_name || "";
    if (phone) phone.value = profile.phone || "";
    if (email) email.value = user.email || "";
    if (district) district.value = driver.district || "";
    if (vehicle) vehicle.value = "Moto";

    // Affichage du nom
    if (profileName) {
      profileName.textContent =
        [profile.first_name, profile.last_name]
          .filter(Boolean)
          .join(" ") || "Livreur 3N SOS";
    }

    // Affichage du statut
    if (statusElement) {
      const labels = {
        pending: "En attente de validation",
        approved: "Compte approuvé",
        suspended: "Compte suspendu"
      };

      statusElement.textContent =
        labels[driver.status] || "Statut inconnu";

      statusElement.className = "status";

      if (driver.status === "approved") {
        statusElement.classList.add("approved");
      } else if (driver.status === "suspended") {
        statusElement.classList.add("suspended");
      }
    }

    // Modification du profil
    if (form) {
      form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const first = firstName?.value.trim() || "";
        const last = lastName?.value.trim() || "";
        const number = phone?.value.trim() || "";
        const area = district?.value.trim() || "";

        if (!first || !last || !number || !area) {
          showMessage("Remplis tous les champs obligatoires.");
          return;
        }

        if (saveButton) {
          saveButton.disabled = true;
          saveButton.textContent = "Enregistrement...";
        }

        try {
          const { error } = await client.rpc(
            "update_driver_profile",
            {
              p_first_name: first,
              p_last_name: last,
              p_phone: number,
              p_district: area
            }
          );

          if (error) {
            console.error(error);

            const errorText =
              String(error.message || "").toLowerCase();

            if (
              error.code === "23505" ||
              errorText.includes("duplicate") ||
              errorText.includes("unique")
            ) {
              showMessage(
                "Ce numéro de téléphone est déjà utilisé."
              );
            } else {
              showMessage(
                "Impossible d'enregistrer les modifications."
              );
            }

            return;
          }

          showMessage(
            "Profil mis à jour avec succès !",
            true
          );

          if (profileName) {
            profileName.textContent = first + " " + last;
          }

        } catch (error) {
          console.error(error);
          showMessage("Une erreur est survenue. Réessaie.");

        } finally {
          if (saveButton) {
            saveButton.disabled = false;
            saveButton.textContent =
              "Enregistrer les modifications";
          }
        }
      });
    }

    // Déconnexion
    if (logoutButton) {
      logoutButton.addEventListener("click", async () => {
        logoutButton.disabled = true;

        const { error } = await client.auth.signOut();

        if (error) {
          console.error(error);
          logoutButton.disabled = false;
          showMessage("Impossible de te déconnecter.");
          return;
        }

        window.location.href = "connexion.html";
      });
    }

  } catch (error) {
    console.error("Erreur profil :", error);
    showMessage("Une erreur inattendue est survenue.");
  }
});
