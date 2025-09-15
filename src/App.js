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

  // filters
  const [category, setCategory] = useState("");
  const [duration, setDuration] = useState("any");
  const [region, setRegion] = useState("IN");
  const [order, setOrder] = useState("relevance");
  const [published, setPublished] = useState("any");
  const [pendingFilters, setPendingFilters] = useState({
    category,
    duration,
    region,
    order,
    published,
  });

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
    const s = io(
      "https://yt-realtime-backend-hgdncxahemg3b6eh.centralindia-01.azurewebsites.net",
      {
        transports: ["websocket", "polling"],
        reconnection: true,
      }
    );
    setSocket(s);

    s.on("connect", () => {
      console.log("✅ Connected to backend", s.id);
      setLoadingInitial(true);
      s.emit("setFilters", filtersRef.current);
    });

    s.on("disconnect", (reason) => {
      console.log("❌ Disconnected:", reason);
    });

    s.on("update", (payload) => {
      if (payload?.error) {
        setApiError(payload.error);
        setVideos([]);
        setNextPageToken(null);
        setLoadingInitial(false);
        setLoadingMore(false);
        return;
      }
      const { videos: list = [], nextPageToken: token = null } = payload || {};
      setApiError(null);
      setVideos(list);
      setNextPageToken(token);
      setLoadingInitial(false);
      setLoadingMore(false);
    });

    s.on("updateMore", (payload) => {
      if (payload?.error) {
        setApiError(payload.error);
        setLoadingMore(false);
        return;
      }
      const { videos: list = [], nextPageToken: token = null } = payload || {};
      setApiError(null);
      setVideos((prev) => [...prev, ...list]);
      setNextPageToken(token);
      setLoadingMore(false);
    });

    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, []);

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

      {/* Filters */}
      <div
        style={{ marginBottom: 16, display: "flex", gap: 12, flexWrap: "wrap" }}
      >
        <label>
          Category:
          <select
            value={pendingFilters.category}
            onChange={(e) =>
              setPendingFilters((p) => ({ ...p, category: e.target.value }))
            }
          >
            <option value="">All</option>
            <option value="1">Film & Animation</option>
            <option value="2">Autos & Vehicles</option>
            <option value="10">Music</option>
            <option value="20">Gaming</option>
            <option value="24">Entertainment</option>
          </select>
        </label>

        <label>
          Duration:
          <select
            value={pendingFilters.duration}
            onChange={(e) =>
              setPendingFilters((p) => ({ ...p, duration: e.target.value }))
            }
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
          >
            <option value="IN">India</option>
            <option value="US">USA</option>
            <option value="GB">UK</option>
            <option value="JP">Japan</option>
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
          >
            <option value="relevance">Relevance</option>
            <option value="date">Upload Date</option>
            <option value="viewCount">View Count</option>
          </select>
        </label>

        <button onClick={applyFilters}>Apply filters</button>
      </div>

      {/* Videos */}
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
                style={{ border: "1px solid #ddd", padding: 10, borderRadius: 8 }}
              >
                <a href={v.url} target="_blank" rel="noreferrer">
                  <img
                    src={v.thumbnail}
                    alt={v.title}
                    style={{ width: "100%", borderRadius: 6 }}
                  />
                </a>
                <h3 style={{ fontSize: 15 }}>{v.title}</h3>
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
