// frontend/src/App.js
import React, { useEffect, useState, useRef } from "react";
import { io } from "socket.io-client";

function App() {
  const [socket, setSocket] = useState(null);
  const [videos, setVideos] = useState([]);
  const [nextPageToken, setNextPageToken] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [apiError, setApiError] = useState(null);

  // active filters (applied)
  const [category, setCategory] = useState("");
  const [duration, setDuration] = useState("any");
  const [region, setRegion] = useState("IN");
  const [order, setOrder] = useState("relevance");
  const [published, setPublished] = useState("any");

  // pending filters (user can change and then click Apply)
  const [pendingFilters, setPendingFilters] = useState({
    category,
    duration,
    region,
    order,
    published,
  });

  // keep pending in sync when selects change
  useEffect(
    () =>
      setPendingFilters({ category, duration, region, order, published }),
    [category, duration, region, order, published]
  );

  // socket setup
  const filtersRef = useRef(pendingFilters);

  useEffect(() => {
    filtersRef.current = pendingFilters;
  }, [pendingFilters]);

  useEffect(() => {
    // 🔥 Connect to Azure backend instead of localhost
    const s = io(
      "https://yt-realtime-backend-hgdncxahemg3b6eh.centralindia-01.azurewebsites.net",
      { transports: ["websocket", "polling"] }
    );
    setSocket(s);

    s.on("connect", () => {
      console.log("✅ Connected to backend", s.id);
      setLoadingInitial(true);
      // request initial data using current pending filters
      const f = filtersRef.current;
      s.emit("setFilters", f);
    });

    s.on("disconnect", (reason) => {
      console.log("❌ Disconnected:", reason);
    });

    s.on("update", (payload) => {
      if (payload?.error) {
        console.warn("Server error:", payload.error);
        setApiError(payload.error);
        setVideos([]);
        setNextPageToken(null);
        setLoadingInitial(false);
        setLoadingMore(false);
        return;
      }
      const { videos: list = [], nextPageToken: token = null } = payload || {};
      console.log("🔁 Received update (replace):", list.length, "next:", token);
      setApiError(null);
      setVideos(list);
      setNextPageToken(token);
      setLoadingInitial(false);
      setLoadingMore(false);
    });

    s.on("updateMore", (payload) => {
      if (payload?.error) {
        console.warn("Server error (loadMore):", payload.error);
        setApiError(payload.error);
        setLoadingMore(false);
        return;
      }
      const { videos: list = [], nextPageToken: token = null } = payload || {};
      console.log("➕ Received updateMore (append):", list.length, "next:", token);
      setApiError(null);
      setVideos((prev) => [...prev, ...(list || [])]);
      setNextPageToken(token);
      setLoadingMore(false);
    });

    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, []);

  // Apply filters (user clicks button)
  const applyFilters = () => {
    if (!socket) return;
    setLoadingInitial(true);
    setVideos([]);
    setNextPageToken(null);
    setApiError(null);
    const f = {
      category: pendingFilters.category,
      duration: pendingFilters.duration,
      region: pendingFilters.region,
      order: pendingFilters.order,
      published: pendingFilters.published,
      maxResults: 8,
    };
    setCategory(f.category);
    setDuration(f.duration);
    setRegion(f.region);
    setOrder(f.order);
    setPublished(f.published);
    socket.emit("setFilters", f);
    console.log("🟢 Applied filters:", f);
  };

  const handleLoadMore = () => {
    if (!socket || !nextPageToken) return;
    setLoadingMore(true);
    setApiError(null);
    console.log("⬆️ Emitting loadMore with token:", nextPageToken);
    socket.emit("loadMore", nextPageToken);
  };

  return (
    <div style={{ padding: 20, fontFamily: "Arial" }}>
      <h1>📺 YouTube Realtime Viewer</h1>

      {apiError && (
        <div
          style={{
            background: "#ffe6e6",
            color: "#8b0000",
            padding: 10,
            borderRadius: 6,
            marginBottom: 12,
          }}
        >
          ⚠️ {apiError}
        </div>
      )}

      {/* ==== Filters ==== */}
      <div
        style={{
          marginBottom: 16,
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <label>
          Category:
          <select
            value={pendingFilters.category}
            onChange={(e) =>
              setPendingFilters((p) => ({ ...p, category: e.target.value }))
            }
            style={{ marginLeft: 8 }}
          >
            <option value="">All</option>
            <option value="1">Film & Animation</option>
            <option value="2">Autos & Vehicles</option>
            <option value="10">Music</option>
            <option value="15">Pets & Animals</option>
            <option value="17">Sports</option>
            <option value="20">Gaming</option>
            <option value="22">People & Blogs</option>
            <option value="23">Comedy</option>
            <option value="24">Entertainment</option>
            <option value="25">News & Politics</option>
            <option value="26">How-to & Style</option>
            <option value="28">Science & Technology</option>
            <option value="29">Nonprofits & Activism</option>
          </select>
        </label>

        <label>
          Duration:
          <select
            value={pendingFilters.duration}
            onChange={(e) =>
              setPendingFilters((p) => ({ ...p, duration: e.target.value }))
            }
            style={{ marginLeft: 8 }}
          >
            <option value="any">Any</option>
            <option value="short">Short (&lt;4m)</option>
            <option value="medium">Medium (4–20m)</option>
            <option value="long">Long (&gt;20m)</option>
          </select>
        </label>

        <label>
          Region:
          <select
            value={pendingFilters.region}
            onChange={(e) =>
              setPendingFilters((p) => ({ ...p, region: e.target.value }))
            }
            style={{ marginLeft: 8 }}
          >
            <option value="IN">India</option>
            <option value="US">USA</option>
            <option value="GB">UK</option>
            <option value="JP">Japan</option>
            <option value="BR">Brazil</option>
            <option value="DE">Germany</option>
          </select>
        </label>

        <label>
          Sort by:
          <select
            value={pendingFilters.order}
            onChange={(e) =>
              setPendingFilters((p) => ({ ...p, order: e.target.value }))
            }
            style={{ marginLeft: 8 }}
          >
            <option value="relevance">Relevance</option>
            <option value="date">Upload Date</option>
            <option value="viewCount">View Count</option>
            <option value="rating">Rating</option>
          </select>
        </label>

        <label>
          Published:
          <select
            value={pendingFilters.published}
            onChange={(e) =>
              setPendingFilters((p) => ({ ...p, published: e.target.value }))
            }
            style={{ marginLeft: 8 }}
          >
            <option value="any">Anytime</option>
            <option value="hour">Last Hour</option>
            <option value="24h">Last 24h</option>
            <option value="today">Today</option>
            <option value="this_week">This Week</option>
            <option value="this_month">This Month</option>
          </select>
        </label>

        <button
          onClick={applyFilters}
          style={{ marginLeft: 8, padding: "6px 10px" }}
        >
          Apply filters
        </button>
      </div>

      {/* ==== Results ==== */}
      {loadingInitial ? (
        <p>⏳ Loading...</p>
      ) : videos.length === 0 ? (
        <p>⚠️ No videos found for these filters.</p>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))",
              gap: 16,
            }}
          >
            {videos.map((v) => (
              <div
                key={v.videoId}
                style={{
                  border: "1px solid #ddd",
                  padding: 10,
                  borderRadius: 8,
                }}
              >
                <a href={v.url} target="_blank" rel="noreferrer">
                  <img
                    src={v.thumbnail}
                    alt={v.title}
                    style={{ width: "100%", borderRadius: 6 }}
                  />
                </a>
                <h3 style={{ fontSize: 15, margin: "8px 0" }}>{v.title}</h3>
                <div style={{ fontSize: 13, color: "#555" }}>
                  <div>👤 {v.channel}</div>
                  <div>👁 {Number(v.views).toLocaleString()} views</div>
                  <div style={{ fontSize: 12, color: "#888" }}>
                    {v.publishedAt?.slice(0, 10)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 16, textAlign: "center" }}>
            <button
              onClick={handleLoadMore}
              disabled={!nextPageToken || loadingMore}
              style={{
                padding: "8px 16px",
                cursor:
                  !nextPageToken || loadingMore ? "not-allowed" : "pointer",
                opacity: !nextPageToken || loadingMore ? 0.6 : 1,
              }}
            >
              {loadingMore
                ? "Loading..."
                : nextPageToken
                ? "Load more"
                : "No more results"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default App;
