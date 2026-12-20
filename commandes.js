
document.addEventListener("DOMContentLoaded", async () => {
  const client = window.supabaseClient;
  const list = document.getElementById("ordersList");
  const refreshBtn = document.getElementById("refreshBtn");

  if (!client || !list) {
    alert("Connexion au serveur indisponible.");
    return;
  }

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
    list.textContent = "Votre compte livreur n'est pas autorisé.";
    return;
  }

  let loading = false;

  function showMessage(message) {
    list.innerHTML = "";

    const box = document.createElement("div");
    box.className = "message";
    box.textContent = message;

    list.appendChild(box);
  }

  function addDetail(container, label, value) {
    const block = document.createElement("div");
    block.className = "detail";

    const small = document.createElement("small");
    small.textContent = label;

    const strong = document.createElement("strong");
    strong.textContent =
      value !== null && value !== undefined && value !== ""
        ? String(value)
        : "Non renseigné";

    block.append(small, strong);
    container.appendChild(block);
  }

  function formatDate(value) {
    if (!value) return "Non renseignée";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "Date indisponible"
      : date.toLocaleString("fr-FR");
  }

  function statusLabel(status) {
    const labels = {
      accepted: "Mission attribuée",
      assigned: "Mission attribuée",
      in_delivery: "En livraison",
      delivered: "Livrée",
      cancelled: "Annulée"
    };

    return labels[status] || status;
  }

  function createOrderCard(order) {
    const card = document.createElement("article");
    card.className = "order";

    const head = document.createElement("div");
    head.className = "order-head";

    const number = document.createElement("span");
    number.className = "order-number";
    number.textContent = "Commande #" + order.id.slice(0, 8);

    const status = document.createElement("span");
    status.className = "status";
    status.textContent = statusLabel(order.status);

    head.append(number, status);

    const details = document.createElement("div");
    details.className = "details";

    addDetail(
      details,
      "Type de commande",
      order.order_type === "parcel" ? "Livraison de colis" : "Gaz"
    );

    addDetail(details, "Nom du client", order.customer_name);
    addDetail(details, "Téléphone du client", order.customer_phone);

    if (order.order_type === "parcel") {
      addDetail(details, "Colis", order.item_description);
      addDetail(details, "Lieu de récupération", order.pickup_address);
      addDetail(details, "Quartier de récupération", order.pickup_district);
      addDetail(details, "Téléphone de récupération", order.pickup_phone);
      addDetail(details, "Téléphone de destination", order.destination_phone);
      addDetail(details, "Adresse de livraison", order.delivery_address);
      addDetail(details, "Quartier de livraison", order.district);
    } else {
      addDetail(details, "Marque de gaz", order.gas_brand);
      addDetail(details, "Format de bouteille", order.gas_size);
      addDetail(details, "Quantité", order.quantity);
      addDetail(details, "Adresse de livraison", order.delivery_address);
      addDetail(details, "Quartier", order.district);
    }

    addDetail(
      details,
      "Distance",
      order.distance_km !== null && order.distance_km !== undefined
        ? order.distance_km + " km"
        : "Non renseignée"
    );

    addDetail(
      details,
      "Votre rémunération",
      order.driver_earning !== null && order.driver_earning !== undefined
        ? Number(order.driver_earning).toLocaleString("fr-FR") + " FCFA"
        : "En attente de calcul"
    );

    addDetail(details, "Date de commande", formatDate(order.created_at));

    card.append(head, details);

    if (order.notes) {
      const notes = document.createElement("p");
      notes.className = "notes";
      notes.textContent = "Précisions : " + order.notes;
      card.appendChild(notes);
    }

    const actions = document.createElement("div");
    actions.className = "actions";

    if (order.customer_phone) {
      const call = document.createElement("a");
      call.className = "action call";
      call.href =
        "tel:" + String(order.customer_phone).replace(/[^\d+]/g, "");
      call.textContent = "📞 Appeler le client";
      actions.appendChild(call);
    }

    // Démarrage sécurisé de la livraison.
    if (order.status === "accepted" || order.status === "assigned") {
      const startBtn = document.createElement("button");
      startBtn.className = "action view";
      startBtn.type = "button";
      startBtn.textContent = "Commencer la livraison";

      startBtn.addEventListener("click", async () => {
        if (startBtn.disabled) return;

        startBtn.disabled = true;
        startBtn.textContent = "Démarrage...";

        try {
          const { error } = await client.rpc("start_delivery", {
            p_order_id: order.id
          });

          if (error) throw error;

          alert("La livraison a commencé !");
          await loadOrders();

        } catch (error) {
          console.error(error);
          alert("Impossible de démarrer : " + error.message);

          startBtn.disabled = false;
          startBtn.textContent = "Commencer la livraison";
        }
      });

      actions.appendChild(startBtn);
    }

    // Finalisation sécurisée de la livraison.
    if (order.status === "in_delivery") {
      const finishBtn = document.createElement("button");
      finishBtn.className = "action call";
      finishBtn.type = "button";
      finishBtn.textContent = "✓ Mission terminée";

      finishBtn.addEventListener("click", async () => {
        const confirmed = confirm(
          "Confirmer que cette livraison est terminée ?"
        );

        if (!confirmed) return;

        finishBtn.disabled = true;
        finishBtn.textContent = "Validation...";

        try {
          const { error } = await client.rpc("complete_delivery", {
            p_order_id: order.id
          });

          if (error) throw error;

          alert("Livraison terminée avec succès !");
          await loadOrders();

        } catch (error) {
          console.error(error);
          alert("Erreur : " + error.message);

          finishBtn.disabled = false;
          finishBtn.textContent = "✓ Mission terminée";
        }
      });

      actions.appendChild(finishBtn);
    }

    if (order.status === "delivered") {
      const done = document.createElement("span");
      done.className = "action view";
      done.textContent = "✓ Livraison terminée";
      actions.appendChild(done);
    }

    if (actions.children.length) {
      card.appendChild(actions);
    }

    return card;
  }

  async function loadOrders() {
    if (loading) return;

    loading = true;

    if (refreshBtn) refreshBtn.disabled = true;

    try {
      const { data, error } = await client
        .from("delivery_orders")
        .select(`
          id,
          customer_name,
          customer_phone,
          delivery_address,
          district,
          gas_size,
          gas_brand,
          quantity,
          notes,
          status,
          assigned_driver_id,
          created_at,
          order_type,
          item_description,
          pickup_address,
          pickup_district,
          pickup_phone,
          destination_phone,
          distance_km,
          driver_earning
        `)
        .eq("assigned_driver_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      list.innerHTML = "";

      const orders = data || [];

      if (!orders.length) {
        showMessage(
          "Aucune mission pour le moment. Les commandes attribuées par l'administration apparaîtront ici automatiquement."
        );
        return;
      }

      orders.forEach(order => {
        list.appendChild(createOrderCard(order));
      });

    } catch (error) {
      console.error(error);
      showMessage("Erreur de chargement : " + error.message);

    } finally {
      loading = false;

      if (refreshBtn) refreshBtn.disabled = false;
    }
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", loadOrders);
  }

  await loadOrders();

  // Actualisation automatique toutes les 15 secondes.
  setInterval(loadOrders, 15000);
});
