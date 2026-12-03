
document.addEventListener("DOMContentLoaded", async () => {
  const client = window.supabaseClient;
  const message = document.getElementById("historyMessage");
  const list = document.getElementById("historyList");

  function showMessage(text) {
    if (message) {
      message.textContent = text;
      message.style.display = "block";
    }
    if (list) list.innerHTML = "";
  }

  if (!client || !message || !list) {
    console.error("Éléments de la page historique introuvables.");
    return;
  }

  showMessage("Chargement de ton historique...");

  try {
    const { data: authData, error: authError } =
      await client.auth.getUser();

    if (authError || !authData.user) {
      window.location.href = "connexion.html";
      return;
    }

    const user = authData.user;

    const { data: driver, error: driverError } = await client
      .from("driver_profiles")
      .select("status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (driverError || !driver || driver.status !== "approved") {
      showMessage("Ton compte livreur n'est pas encore autorisé.");
      return;
    }

    const { data: orders, error } = await client
      .from("delivery_orders")
      .select(`
        id,
        customer_name,
        customer_phone,
        delivery_address,
        district,
        gas_size,
        quantity,
        notes,
        status,
        distance_km,
        driver_earning,
        created_at,
        updated_at
      `)
      .eq("assigned_driver_id", user.id)
      .in("status", ["delivered", "cancelled"])
      .order("updated_at", { ascending: false });

    if (error) {
      console.error(error);
      showMessage("Impossible de charger ton historique.");
      return;
    }

    list.innerHTML = "";

    if (!orders || orders.length === 0) {
      showMessage("Tu n'as pas encore de livraison terminée ou annulée.");
      return;
    }

    message.style.display = "none";

    function formatDate(date) {
      if (!date) return "Non disponible";

      const parsed = new Date(date);

      if (Number.isNaN(parsed.getTime())) {
        return "Date indisponible";
      }

      return parsed.toLocaleString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    }

    function addDetail(container, label, value) {
      const item = document.createElement("div");
      item.className = "history-detail";

      const small = document.createElement("small");
      small.textContent = label;

      const strong = document.createElement("strong");
      strong.textContent =
        value === null || value === undefined || value === ""
          ? "Non renseigné"
          : String(value);

      item.append(small, strong);
      container.appendChild(item);
    }

    orders.forEach(order => {
      const card = document.createElement("article");
      card.className = "history-card";

      const top = document.createElement("div");
      top.className = "history-top";

      const title = document.createElement("h3");
      title.textContent =
        "Commande #" + String(order.id).slice(0, 8);

      const status = document.createElement("span");
      status.className =
        "history-status " +
        (order.status === "delivered"
          ? "status-delivered"
          : "status-cancelled");

      status.textContent =
        order.status === "delivered" ? "Terminée" : "Annulée";

      top.append(title, status);

      const details = document.createElement("div");
      details.className = "history-details";

      addDetail(details, "Client", order.customer_name);
      addDetail(details, "Téléphone", order.customer_phone);
      addDetail(details, "Adresse", order.delivery_address);
      addDetail(details, "Quartier", order.district);
      addDetail(details, "Bouteille de gaz", order.gas_size);
      addDetail(details, "Quantité", order.quantity);
      addDetail(details, "Date de commande", formatDate(order.created_at));
      addDetail(details, "Dernière mise à jour", formatDate(order.updated_at));

      if (order.status === "delivered") {
        addDetail(
          details,
          "Distance",
          order.distance_km !== null
            ? Number(order.distance_km).toLocaleString("fr-FR") + " km"
            : "En attente de validation"
        );

        addDetail(
          details,
          "Gain de livraison",
          order.driver_earning !== null
            ? Number(order.driver_earning).toLocaleString("fr-FR") + " FCFA"
            : "En attente de calcul"
        );
      }

      if (order.notes) {
        addDetail(details, "Instructions", order.notes);
      }

      card.append(top, details);
      list.appendChild(card);
    });

  } catch (error) {
    console.error("Erreur historique :", error);
    showMessage("Une erreur est survenue lors du chargement de ton historique.");
  }
});
