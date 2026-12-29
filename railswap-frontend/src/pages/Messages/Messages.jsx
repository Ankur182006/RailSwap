
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../services/api";
import "./Messages.css";

const getRequests = (response) =>
  response?.requests ||
  response?.exchangeRequests ||
  response?.data?.requests ||
  [];

const getOtherUser = (item) => {
  const currentUser = JSON.parse(
    localStorage.getItem("currentUser") || "null"
  );

  const currentId = String(
    currentUser?._id || currentUser?.id || ""
  );

  const users = [
    item?.requester,
    item?.receiver,
    item?.sender,
    item?.recipient,
    item?.user,
  ].filter(Boolean);

  return users.find(
    (user) => String(user?._id || user?.id || "") !== currentId
  );
};

const getName = (user) =>
  user?.name ||
  user?.fullName ||
  user?.username ||
  "RailSwap Traveller";

const getInitials = (name) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

const formatDate = (date) => {
  if (!date) return "Recently accepted";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "Recently accepted";

  return value.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export default function Messages() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let live = true;

    const loadConversations = async () => {
      try {
        setLoading(true);
        setError("");

        const [receivedResponse, sentResponse, seatSwapResponse] = await Promise.all([
          api.getReceivedRequests(), api.getSentRequests(), api.getSeatSwapDashboard(),
        ]);

        const received = getRequests(receivedResponse);
        const sent = getRequests(sentResponse);

        const unique = new Map();

        [...received, ...sent]
          .filter((item) => item?.status === "accepted")
          .forEach((item) => {
            if (item?._id) unique.set(String(item._id), item);
          });

        const seatSwapProposals = [ ...(seatSwapResponse?.receivedProposals || []), ...(seatSwapResponse?.sentProposals || []) ]
          .filter(item => ["accepted", "completed"].includes(item?.status))
          .map(item => ({ ...item, conversationType:"seatswap", requester:item.requester || item.requesterUser || null, receiver:item.requestOwner || null }));
        seatSwapProposals.forEach(item => unique.set(`seatswap:${item._id}`, item));
        const conversations = [...unique.values()].sort(
          (a, b) =>
            new Date(b.updatedAt || b.createdAt || 0) -
            new Date(a.updatedAt || a.createdAt || 0)
        );

        if (live) setItems(conversations);
      } catch (err) {
        if (live) {
          setError(
            err?.message || "Unable to load conversations. Please try again."
          );
        }
      } finally {
        if (live) setLoading(false);
      }
    };

    loadConversations();

    return () => {
      live = false;
    };
  }, []);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return items;

    return items.filter((item) => {
      const user = getOtherUser(item);
      const name = getName(user).toLowerCase();
      const id = String(item._id || "").toLowerCase();
      const train = String(
        item.trainNumber || item.train?.trainNumber || ""
      ).toLowerCase();

      return name.includes(query) || id.includes(query) || train.includes(query);
    });
  }, [items, search]);

  return (
    <main className="messages-page">
      <div className="messages-container">
        <header className="messages-header">
          <div>
            <div className="messages-breadcrumb">
              RAILSWAP <span>/</span> INBOX
            </div>

            <h1>Messages</h1>

            <p>
              Your private conversations with travellers after a swap
              proposal is accepted.
            </p>
          </div>

          <div className="messages-count">
            <span>{items.length}</span>
            <small>Active conversations</small>
          </div>
        </header>

        <section className="messages-panel">
          <div className="messages-toolbar">
            <div>
              <h2>Your conversations</h2>
              <p>Only accepted swap conversations appear here.</p>
            </div>

            <label className="messages-search">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Search conversations..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search conversations"
              />
            </label>
          </div>

          {loading ? (
            <div className="messages-list" aria-label="Loading conversations">
              {[1, 2, 3].map((item) => (
                <div className="conversation-skeleton" key={item}>
                  <div className="skeleton-avatar" />
                  <div className="skeleton-content">
                    <div className="skeleton-line wide" />
                    <div className="skeleton-line short" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="messages-state" role="alert">
              <div className="state-icon">!</div>
              <h3>Unable to load messages</h3>
              <p>{error}</p>
              <button
                className="messages-retry"
                onClick={() => window.location.reload()}
              >
                Try again
              </button>
            </div>
          ) : filteredItems.length ? (
            <div className="messages-list">
              {filteredItems.map((item) => {
                const user = getOtherUser(item);
                const name = getName(user);
                const initials = getInitials(name);
                const date = item.updatedAt || item.createdAt;

                return (
                  <article className="conversation-card" key={item._id}>
                    <div className="conversation-avatar">
                      {initials || "R"}
                    </div>

                    <div className="conversation-details">
                      <div className="conversation-top">
                        <div>
                          <h3>{name}</h3>
                          <span className="conversation-status">
                            <span />
                            {item.status === "completed" ? "Swap completed · Chat open" : "Swap accepted · Chat open"}
                          </span>
                        </div>

                        <time>{formatDate(date)}</time>
                      </div>

                      <p className="conversation-description">
                        {item.conversationType === "seatswap" ? "Your SeatSwap proposal conversation is available." : "Your RailSwap exchange conversation is ready."}
                      </p>

                      <div className="conversation-bottom">
                        <span className="conversation-id">
                          Swap ID: {String(item._id).slice(-8).toUpperCase()}
                        </span>

                        <Link
                          className="open-chat-button"
                          to={item.conversationType === "seatswap" ? `/chat/seatswap/${item._id}` : `/chat/${item._id}`}
                        >
                          Open chat <span aria-hidden="true">→</span>
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="messages-state">
              <div className="state-icon"><i className="fa-solid fa-envelope" aria-hidden="true" /></div>
              <h3>
                {search ? "No conversations found" : "No conversations yet"}
              </h3>
              <p>
                {search
                  ? "Try searching with another name or request ID."
                  : "Once another traveller accepts your swap proposal, your private conversation will appear here."}
              </p>

              {!search && (
                <Link className="messages-browse-button" to="/seat-swap">
                  Explore SeatSwap <span aria-hidden="true">→</span>
                </Link>
              )}
            </div>
          )}
        </section>

        <footer className="messages-footer">
          <span><i className="fa-solid fa-lock" aria-hidden="true" /></span>
          Your conversations are intended only for the swap participants.
          Avoid sharing sensitive ticket or personal information.
        </footer>
      </div>
    </main>
  );
}
