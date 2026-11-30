import axios from "axios";
import moment from "moment";

const normalizeBaseUrl = (url) => (url ? url.replace(/\/+$/, "") : url);
const DEV_API_BASE_URL = "https://api.qa.littleknownplanet.com/api";

export const normalizePublicImageUrl = (url) => {
  if (!url) return null;
  const raw = String(url).trim();
  if (!raw) return null;

  if (raw.startsWith("/public-objects/")) return raw;
  if (raw.startsWith("/images/")) return raw;

  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    if (raw.includes("blob.core.windows.net/lead-documents/")) {
      const relativePart = raw.split("blob.core.windows.net/lead-documents/")[1] || "";
      const pathOnly = relativePart.split("?")[0];
      const decodedPath = decodeURIComponent(pathOnly);
      const normalizedPath = decodedPath.replaceAll("%2F", "/").replace(/\\/g, "/");
      return `/public-objects/${encodeURI(normalizedPath)}`;
    }
    return raw;
  }

  if (raw.startsWith("/")) return raw;

  const [pathPart] = raw.split("?");
  const decodedPath = decodeURIComponent(pathPart);
  const normalizedPath = decodedPath.replaceAll("%2F", "/").replace(/\\/g, "/");
  return `/public-objects/${encodeURI(normalizedPath)}`;
};



const resolveRuntimeApiBaseUrl = () => {
  const runtimeEnv = String(
    process.env.REACT_APP_RUNTIME_ENV || process.env.NODE_ENV || "development"
  )
    .trim()
    .toLowerCase();

  if (runtimeEnv === "development") {
    return normalizeBaseUrl(process.env.REACT_APP_API_URL_DEV);
  }

  if (runtimeEnv === "qa") {
    return normalizeBaseUrl(process.env.REACT_APP_API_URL_QA);
  }

  if (runtimeEnv === "production" || runtimeEnv === "prod") {
    return normalizeBaseUrl(process.env.REACT_APP_API_URL_PROD);
  }

  return null;
};

const API_BASE_URL =
  normalizeBaseUrl(process.env.REACT_APP_API_URL) ||
  resolveRuntimeApiBaseUrl() ||
  DEV_API_BASE_URL;

export const DEFAULT_API_BASE_URL = (() => {
  return API_BASE_URL;

})();


// Get API base URL from environment variable or use default
// Priority:
// 1. REACT_APP_API_URL environment variable
// 2. Runtime environment-specific base URL
const getApiBaseURL = () => {
  if (process.env.REACT_APP_API_URL) {
    return normalizeBaseUrl(process.env.REACT_APP_API_URL);
  }

  return DEFAULT_API_BASE_URL;
};

const getOrdersApiBaseURL = () => {
  if (process.env.REACT_APP_ORDERS_API_URL) {
    return normalizeBaseUrl(process.env.REACT_APP_ORDERS_API_URL);

  }

  return DEFAULT_API_BASE_URL;
};
// ✅ Create axios instance with base URL
export const ListingsAPI = axios.create({
  baseURL: getApiBaseURL(),
  headers: { "Content-Type": "application/json" },
});

export const OrdersAPI = axios.create({
  baseURL: getOrdersApiBaseURL(),
  headers: { "Content-Type": "application/json" },
});

const firstDefined = (...values) => {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }
  return null;
};

const firstFiniteNumber = (...values) => {
  for (const value of values) {
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric;
    }
  }
  return null;
};

export const normalizeOrderPaymentSession = (payload, fallback = {}) => {
  const data = payload?.data && typeof payload.data === "object" ? payload.data : null;
  const order =
    payload?.order ||
    data?.order ||
    (payload && typeof payload === "object" && !Array.isArray(payload) ? payload : null);
  const payment =
    payload?.payment ||
    data?.payment ||
    order?.payment ||
    null;

  const orderId = firstDefined(
    fallback?.orderId,
    payload?.orderId,
    data?.orderId,
    order?.orderId,
    order?.id,
    payload?.id,
    data?.id
  );

  const holdExpiresAt = firstDefined(
    payload?.holdExpiresAt,
    payload?.seatHoldExpiresAt,
    data?.holdExpiresAt,
    data?.seatHoldExpiresAt,
    payment?.holdExpiresAt,
    payment?.seatHoldExpiresAt,
    order?.holdExpiresAt,
    order?.seatHoldExpiresAt,
    fallback?.holdExpiresAt,
    fallback?.seatHoldExpiresAt
  );

  return {
    raw: payload,
    orderId,
    holdExpiresAt,
    seatHoldExpiresAt: holdExpiresAt,
    orderStatus: firstDefined(payload?.orderStatus, data?.orderStatus, order?.orderStatus, fallback?.orderStatus),
    paymentStatus: firstDefined(
      payload?.paymentStatus,
      data?.paymentStatus,
      payment?.paymentStatus,
      order?.paymentStatus,
      fallback?.paymentStatus
    ),
    payment: {
      razorpayOrderId: firstDefined(
        payment?.razorpayOrderId,
        payment?.razorpay_order_id,
        order?.razorpayOrderId,
        order?.razorpay_order_id,
        payload?.razorpayOrderId,
        payload?.razorpay_order_id,
        data?.razorpayOrderId,
        data?.razorpay_order_id,
        fallback?.razorpayOrderId
      ),
      razorpayKeyId: firstDefined(
        payment?.razorpayKeyId,
        payment?.razorpay_key_id,
        payment?.keyId,
        order?.razorpayKeyId,
        order?.razorpay_key_id,
        order?.keyId,
        payload?.razorpayKeyId,
        payload?.razorpay_key_id,
        payload?.keyId,
        data?.razorpayKeyId,
        data?.razorpay_key_id,
        data?.keyId,
        fallback?.razorpayKeyId
      ),
      amount: firstFiniteNumber(
        payment?.amount,
        order?.amount,
        payload?.amount,
        data?.amount,
        fallback?.amount
      ),
      currency: firstDefined(
        payment?.currency,
        order?.currency,
        payload?.currency,
        data?.currency,
        fallback?.currency,
        "INR"
      ),
    },
  };
};

// ✅ Automatically attach JWT if available
ListingsAPI.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("jwtToken");
    const fullURL = `${config.baseURL}${config.url}`;

    // console.log("🌐 Axios Request Interceptor:");
    // console.log("  - Method:", config.method?.toUpperCase());
    // console.log("  - Base URL:", config.baseURL);
    // console.log("  - URL:", config.url);
    // console.log("  - Full URL:", fullURL);
    // console.log("  - Data:", config.data);
    // console.log("  - Headers:", config.headers);

    if (token) {
      // Ensure headers object exists
      config.headers = config.headers || {};
      config.headers["Authorization"] = `Bearer ${token}`;
      //console.log("🔑 JWT token attached to request:", config.url);
    }
  }
  return config;
});


OrdersAPI.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("jwtToken");
    const fullURL = `${config.baseURL}${config.url}`;

    // console.log("Orders API Request:");
    // console.log("  - Method:", config.method?.toUpperCase());
    // console.log("  - Base URL:", config.baseURL);
    // console.log("  - URL:", config.url);
    // console.log("  - Full URL:", fullURL);
    // console.log("  - Data:", config.data);
    // console.log("  - Headers:", config.headers);

    if (token) {
      config.headers = config.headers || {};
      config.headers["Authorization"] = `Bearer ${token}`;
    }
  }
  return config;
});

OrdersAPI.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const status = error.response.status;
      const message = error.response.data?.message || error.message;
      if (status === 401) {
        console.warn(`⚠️ Orders API 401 Unauthorized: ${message}`);
      } else {
        console.error(`❌ Orders API Error ${status}: ${message}`, {
          url: error.config?.url,
          method: error.config?.method,
          data: error.response.data,
        });
      }
    }
    error.isHandled = true;
    return Promise.reject(error);
  }
);

// ✅ Handle response errors gracefully - prevent unhandled promise rejections
ListingsAPI.interceptors.response.use(
  (response) => response,
  (error) => {
    // Log error but don't show alert - let the calling code handle it
    if (error.response) {
      // Server responded with error status
      const status = error.response.status;
      const message = error.response.data?.message || error.message;

      // Check if this is a non-critical endpoint that can fail silently
      const url = error.config?.url || '';
      const isCompleteExpiredEndpoint = url.includes('/orders/complete-expired');
      const isCancelPreviewEndpoint = url.includes('/cancel-preview');
      const isEventEndpoint = url.includes('/events/');

      // Suppress error logging for non-critical endpoints (500 errors)
      // These endpoints are handled gracefully by the calling code
      if (status === 500 && isCompleteExpiredEndpoint) {
        error.isHandled = true;
        // Don't log as error - silently handle it
        // The calling function (getCompleteExpiredOrders) will handle it gracefully
        return Promise.reject(error);
      }

      const isEligibleBookings = url.includes('/reviews/eligible-bookings');
      const isLeadsEndpoint = url.includes('/leads/');

      // Suppress expected validation errors for specific noisy endpoints
      if (
        (status === 400 && isCancelPreviewEndpoint) || 
        (status === 403 && isEventEndpoint) ||
        (status === 401 && (isEligibleBookings || isLeadsEndpoint))
      ) {
        error.isHandled = true;
        return Promise.reject(error);
      }

      // Only log, don't throw for 400 errors (they might be expected)
      if (status === 400) {
        console.warn(`⚠️ API 400 Error: ${message || 'Bad Request'}`, {
          url: error.config?.url,
          method: error.config?.method,
          data: error.response.data
        });
        // For 400 errors, we can optionally return a resolved promise with null
        // But we'll still reject so calling code can handle it, but mark it as handled
        error.isHandled = true;
      } else {
        console.error(`❌ API Error ${status}: ${message}`, {
          url: error.config?.url,
          method: error.config?.method,
          data: error.response.data
        });
      }
    } else if (error.request) {
      // Request was made but no response received
      console.error("❌ Network Error: No response from server", error.request);
    } else {
      // Something else happened
      console.error("❌ Error:", error.message);
    }

    // Mark error as handled to prevent browser alerts
    error.isHandled = true;

    // Return the error so calling code can handle it
    return Promise.reject(error);
  }
);

// ✅ Function to call listings API
export const getListings = async (
  businessInterest = "EXPERIENCE",
  limit = 50,
  offset = 0
) => {
  try {
    const response = await ListingsAPI.get("/public/listings", {
      params: { businessInterest, limit, offset },
    });
    // Normalize response to always return an array of listings so callers
    // (like the Catalog component) can safely call `.map` without changing
    // the existing UI code.
    const payload = response.data;
    // console.log("✅ Listings fetched (raw):", payload);

    // If payload is already an array - return it
    if (Array.isArray(payload)) return payload;

    // If payload is an object, try common array properties or a single item
    if (payload && typeof payload === "object") {
      if (Array.isArray(payload.data)) return payload.data;
      if (Array.isArray(payload.items)) return payload.items;
      if (Array.isArray(payload.listings)) return payload.listings;

      // If API returned a single listing object, wrap it in an array
      if (payload.listingId || payload.listing_id || payload.id) return [payload];

      // As a last resort, try to find the first array in the object whose
      // elements look like listings (have listingId or id)
      const firstCandidate = Object.values(payload).find(
        (v) =>
          Array.isArray(v) &&
          v.length > 0 &&
          (v[0].listingId || v[0].listing_id || v[0].id)
      );
      if (Array.isArray(firstCandidate)) return firstCandidate;
    }

    // Fallback to empty array to avoid downstream errors
    return [];
  } catch (error) {
    console.error("❌ Error fetching listings:", error);
    throw error;
  }
};

// Get listings filtered by category type/values and business interest id
// API: GET /api/public/listings/filter
export const getFilteredListings = async ({
  businessInterestId,
  categoryType,
  categoryValues = [],
  primaryCategoryId,
  subcategoryId,
  tags,
  ratingFilter,
  minPrice,
  maxPrice,
  limit = 20,
  offset = 0,
  sortBy = "newest",
} = {}) => {
  try {
    if (!businessInterestId) {
      throw new Error("businessInterestId is required");
    }

    const normalizedCategoryValues = Array.isArray(categoryValues)
      ? categoryValues.filter((value) => value != null && String(value).trim() !== "")
      : (typeof categoryValues === "string" ? categoryValues.split(",").filter(Boolean) : []);

    const params = {
      businessInterestId,
      limit,
      offset,
      sortBy,
    };

    Object.entries({ primaryCategoryId, subcategoryId, tags }).forEach(([key, value]) => {
      if (value != null && String(value).trim()) params[key] = Array.isArray(value) ? value.join(",") : value;
    });

    if (categoryType) {
      params.categoryType = categoryType;
    }
    if (normalizedCategoryValues.length > 0) {
      params.categoryValues = normalizedCategoryValues.join(",");
    }
    if (ratingFilter !== undefined && ratingFilter !== null && String(ratingFilter).trim() !== "") {
      params.ratingFilter = Number(ratingFilter);
    }
    if (minPrice !== undefined && minPrice !== null && Number(minPrice) >= 0) {
      params.minPrice = Number(minPrice);
    }
    if (maxPrice !== undefined && maxPrice !== null && Number(maxPrice) >= 0) {
      params.maxPrice = Number(maxPrice);
    }

    // console.log("🔎 Filter API Request:", {
    //   endpoint: "/api/public/listings/filter",
    //   axiosPath: "/public/listings/filter",
    //   params,
    // });

    const response = await ListingsAPI.get("/public/listings/filter", { params });
    const payload = response.data;
    //console.log("✅ Filtered listings fetched (raw):", payload);

    let listings = [];
    let totalCount = null;
    let hasMore = null;

    if (Array.isArray(payload)) {
      listings = payload;
    } else if (payload && typeof payload === "object") {
      if (Array.isArray(payload.data)) listings = payload.data;
      else if (Array.isArray(payload.items)) listings = payload.items;
      else if (Array.isArray(payload.listings)) listings = payload.listings;
      else if (Array.isArray(payload.results)) listings = payload.results;

      if (payload.totalCount !== undefined) totalCount = payload.totalCount;
      else if (payload.total !== undefined) totalCount = payload.total;
      else if (payload.count !== undefined) totalCount = payload.count;
      else if (payload.pagination?.totalItems !== undefined) totalCount = payload.pagination.totalItems;

      if (payload.hasMore !== undefined) hasMore = payload.hasMore;
      else if (payload.has_more !== undefined) hasMore = payload.has_more;
      else if (payload.pagination?.hasNextPage !== undefined) hasMore = payload.pagination.hasNextPage;
    }

    return {
      listings: Array.isArray(listings) ? listings : [],
      totalCount,
      hasMore,
      raw: payload,
    };
  } catch (error) {
    console.error("❌ Error fetching filtered listings:", error.response?.data || error.message);
    throw error;
  }
};

const normalizePublicFilterPayload = (payload, collectionKeys = []) => {
  let listings = [];
  let totalCount = null;
  let hasMore = null;

  if (Array.isArray(payload)) {
    listings = payload;
  } else if (payload && typeof payload === "object") {
    for (const key of collectionKeys) {
      if (Array.isArray(payload[key])) {
        listings = payload[key];
        break;
      }
    }

    if (!Array.isArray(listings) && payload.data && typeof payload.data === "object") {
      for (const key of collectionKeys) {
        if (Array.isArray(payload.data[key])) {
          listings = payload.data[key];
          break;
        }
      }
    }

    if (!Array.isArray(listings) || listings.length === 0) {
      if (Array.isArray(payload.data)) listings = payload.data;
      else if (Array.isArray(payload.items)) listings = payload.items;
      else if (Array.isArray(payload.listings)) listings = payload.listings;
      else if (Array.isArray(payload.results)) listings = payload.results;
    }

    if (payload.totalCount !== undefined) totalCount = payload.totalCount;
    else if (payload.total !== undefined) totalCount = payload.total;
    else if (payload.count !== undefined) totalCount = payload.count;
    else if (payload.pagination?.totalItems !== undefined) totalCount = payload.pagination.totalItems;

    if (payload.hasMore !== undefined) hasMore = payload.hasMore;
    else if (payload.has_more !== undefined) hasMore = payload.has_more;
    else if (payload.pagination?.hasNextPage !== undefined) hasMore = payload.pagination.hasNextPage;
  }

  return {
    listings: Array.isArray(listings) ? listings : [],
    totalCount,
    hasMore,
    raw: payload,
  };
};

export const filterEventListings = async (filters = {}) => {
  try {
    const response = await ListingsAPI.get("/public/events/filter", {
      params: filters,
    });
    const payload = response.data;
    //console.log("✅ Event listings filtered (raw):", payload);
    return normalizePublicFilterPayload(payload, ["events", "eventListings"]);
  } catch (error) {
    console.error("❌ Error filtering event listings:", error.response?.data || error.message);
    throw error;
  }
};

export const filterStayListings = async (filters = {}) => {
  try {
    const params = { ...filters };
    if (params.guestCount === undefined || params.guestCount === null) {
      if (params.guests !== undefined && params.guests !== null) {
        if (typeof params.guests === "object") {
          const total = (Number(params.guests?.adults || 0) + Number(params.guests?.children || 0)) || Number(params.guests?.guestCount || 0);
          if (total > 0) params.guestCount = total;
        } else if (Number(params.guests) > 0) {
          params.guestCount = Number(params.guests);
        }
      } else if (params.adults !== undefined || params.children !== undefined) {
        const total = Number(params.adults || 0) + Number(params.children || 0);
        if (total > 0) params.guestCount = total;
      }
    }

    const response = await ListingsAPI.get("/public/stays/filter", {
      params,
    });
    const payload = response.data;
    //console.log("✅ Stay listings filtered (raw):", payload);
    return normalizePublicFilterPayload(payload, ["stays", "stayListings"]);
  } catch (error) {
    console.error("❌ Error filtering stay listings:", error.response?.data || error.message);
    throw error;
  }
};

// Get available filters for a business interest
// API: GET /api/public/business-interest-filters/:businessInterestId
export const getBusinessInterestFilters = async (businessInterestId) => {
  try {
    if (!businessInterestId) {
      throw new Error("businessInterestId is required");
    }

    const response = await ListingsAPI.get(`/public/business-interest-filters/${businessInterestId}`);
    const payload = response.data;
    //console.log(`✅ Business interest filters fetched (${businessInterestId}):`, payload);
    return payload;
  } catch (error) {
    console.error("❌ Error fetching business interest filters:", error.response?.data || error.message);
    throw error;
  }
};

export const getBusinessInterests = async () => {
  try {
    const response = await ListingsAPI.get("/business-interests");
    const payload = response.data;
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.items)) return payload.items;
    return [];
  } catch (error) {
    console.error("Error fetching business interests:", error.response?.data || error.message);
    throw error;
  }
};

export const getOrderCancelPreview = async (orderId) => {
  try {
    if (!orderId) {
      throw new Error("orderId is required");
    }

    const orderIdNum = Number(orderId);
    const orderIdStr = (!isNaN(orderIdNum) && orderIdNum > 0) ? String(orderIdNum) : String(orderId);

    const response = await ListingsAPI.get(`/orders/${orderIdStr}/cancel-preview`);
    return response.data;
  } catch (error) {
    // Only log unexpected errors (not 400 validation errors which are handled silently by interceptor)
    if (error.response?.status !== 400) {
      console.error("❌ Error fetching cancel preview:", error.response?.data || error.message);
    }
    throw error;
  }
};

export const getOrderRefundDetails = async (orderId) => {
  try {
    if (!orderId) {
      throw new Error("orderId is required");
    }

    const orderIdNum = Number(orderId);
    const orderIdStr = (!isNaN(orderIdNum) && orderIdNum > 0) ? String(orderIdNum) : String(orderId);

    const response = await ListingsAPI.get(`/orders/${orderIdStr}/refund-details`);
    return response.data;
  } catch (error) {
    console.error("❌ Error fetching refund details:", error.response?.data || error.message);
    throw error;
  }
};


// ✅ Create a stay order
export const createStayOrder = async (orderData) => {
  try {
    //console.log("📤 Creating stay order:", JSON.stringify(orderData, null, 2));
    // Use ListingsAPI (relative /api path) — the proxy forwards to http://69.62.77.33:8080
    // This avoids direct browser-to-server calls that trigger CORS errors
    const response = await ListingsAPI.post("/orders/stay", orderData);
    //console.log("✅ Stay order created successfully:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ Error creating stay order:", error.response?.data || error.message);
    throw error;
  }
};

// ✅ Calculate experience total pricing
export const calculateExperienceTotal = async (bookingData) => {
  try {
    const response = await ListingsAPI.post("/pricing/experience/calculate-total", bookingData);
    return response.data;
  } catch (error) {
    console.error("❌ Error calculating experience total:", error.response?.data || error.message);
    throw error;
  }
};

// ✅ Calculate event total pricing
export const calculateEventTotal = async (bookingData) => {
  try {
    const response = await ListingsAPI.post("/pricing/event/calculate-total", bookingData);
    return response.data;
  } catch (error) {
    console.error("❌ Error calculating event total:", error.response?.data || error.message);
    throw error;
  }
};

// ✅ Calculate stay total pricing
export const calculateStayTotal = async (bookingData) => {
  try {
    const response = await ListingsAPI.post("/pricing/stay/calculate-total", bookingData);
    return response.data;
  } catch (error) {
    console.error("❌ Error calculating stay total:", error.response?.data || error.message);
    throw error;
  }
};

export const saveGuestDetails = async (orderId, data) => {
  try {
    if (!orderId) throw new Error("orderId is required");
    const orderIdStr = String(orderId);
    const response = await ListingsAPI.post(`/orders/${orderIdStr}/checkout/guest-details`, data);
    return response.data;
  } catch (error) {
    console.error("❌ Error saving guest details:", error.response?.data || error.message);
    throw error;
  }
};

// Function to get single listing by id
export const getListing = async (id) => {
  try {
    const response = await ListingsAPI.get(`/public/listings/${id}`);
    const payload = response.data;
    //console.log("✅ Listing fetched (raw):", payload);

    // If response is wrapped in an object with a listing property, unwrap
    if (payload && typeof payload === "object") {
      if (payload.listing) return payload.listing;
      if (payload.data && !Array.isArray(payload.data)) return payload.data;
    }

    return payload;
  } catch (error) {
    console.error("❌ Error fetching listing:", error);
    throw error;
  }
};

export const getPolicyDocuments = async () => {
  try {
    const response = await ListingsAPI.get(`/public/policy-documents`);
    const payload = response.data;
    if (payload && typeof payload === "object" && payload.data !== undefined) {
      return payload.data;
    }
    return payload;
  } catch (error) {
    console.error("❌ Error fetching policy documents:", error.response?.data || error.message);
    throw error;
  }
};

export const getListingMedia = async (listingId) => {
  try {
    if (!listingId) {
      throw new Error("listingId is required");
    }

    const response = await ListingsAPI.get(`/listings/${listingId}/media`);
    const payload = response.data;
    //console.log("✅ Listing media fetched (raw):", payload);

    const mediaArray = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.media)
          ? payload.media
          : [];

    return mediaArray.map((item) => {
      if (typeof item === "string") return normalizePublicImageUrl(item);
      if (item && typeof item === "object") {
        const rawUrl = item.url || item.fileUrl || item.blobName || item.imageUrl;
        return normalizePublicImageUrl(rawUrl);
      }
      return null;
    }).filter(Boolean);
  } catch (error) {
    console.error("❌ Error fetching listing media:", error.response?.data || error.message);
    throw error;
  }
};

export const getListingAddons = async (listingId) => {
  try {
    if (!listingId) throw new Error("listingId is required");
    const response = await ListingsAPI.get(`/listings/${listingId}/addons`);
    const payload = response.data;
    //console.log("✅ Listing addons fetched (raw):", payload);
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.addons)) return payload.addons;
    return [];
  } catch (error) {
    console.error("❌ Error fetching listing addons:", error.response?.data || error.message);
    return [];
  }
};

// Function to get customer orders
export const getCustomerOrders = async (limit = 20, page = 1) => {
  try {
    const offset = (page - 1) * limit;
    const response = await ListingsAPI.get("/orders/customer/my-orders", {
      params: { limit, offset, _t: Date.now() },
    });
    const payload = response.data;
    //console.log("✅ Customer orders fetched (raw):", payload);

    // If payload is already an array - return it
    if (Array.isArray(payload)) return payload;

    // If payload is an object, try common array properties
    if (payload && typeof payload === "object") {
      if (Array.isArray(payload.data)) return payload.data;
      if (Array.isArray(payload.items)) return payload.items;
      if (Array.isArray(payload.orders)) return payload.orders;
    }

    // Fallback to empty array
    return [];
  } catch (error) {
    console.error("❌ Error fetching customer orders:", error);
    throw error;
  }
};

// Function to get slot details by slot ID
export const getSlotDetails = async (slotId) => {
  try {
    const response = await ListingsAPI.get(`/public/listings/slots/${slotId}`);
    const payload = response.data;
    //console.log("✅ Slot details fetched (raw):", payload);

    // If response is wrapped, unwrap it
    if (payload && typeof payload === "object") {
      if (payload.slot) return payload.slot;
      if (payload.data && !Array.isArray(payload.data)) return payload.data;
    }

    return payload;
  } catch (error) {
    console.error("❌ Error fetching slot details:", error);
    throw error;
  }
};

// Phone Authentication API functions
// Send OTP to phone number
export const sendPhoneOTP = async (phone, countryCode = "+91") => {
  try {
    const response = await ListingsAPI.post("/customers/auth/phone/send-otp", {
      phone,
      countryCode,
    });
    //console.log("✅ OTP sent successfully:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ Error sending OTP:", error);
    throw error;
  }
};

// Verify OTP and login
export const verifyPhoneOTP = async (phone, otp, countryCode = "+91", firstName = "", lastName = "", dateOfBirth = "") => {
  try {
    const response = await ListingsAPI.post("/customers/auth/phone/verify-otp", {
      phone,
      otp,
      countryCode,
      firstName,
      lastName,
      dateOfBirth,
    });
    //console.log("✅ OTP verified successfully:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ Error verifying OTP:", error);
    throw error;
  }
};

// Send OTP to reverify phone number
export const sendReverifyPhoneOTP = async (phone, countryCode = "+91") => {
  try {
    const response = await ListingsAPI.post("/customers/auth/phone/reverify/send-otp", {
      phone,
      countryCode,
    });
    return response.data;
  } catch (error) {
    console.error("❌ Error sending reverify OTP:", error);
    throw error;
  }
};

// Verify OTP for reverify phone number
export const verifyReverifyPhoneOTP = async (phone, otp, countryCode = "+91") => {
  try {
    const response = await ListingsAPI.post("/customers/auth/phone/reverify/verify-otp", {
      phone,
      otp,
      countryCode,
    });
    return response.data;
  } catch (error) {
    console.error("❌ Error verifying reverify OTP:", error);
    throw error;
  }
};

// Request Hosting OTP
export const requestHostingOtp = async (hostingData) => {
  try {
    const response = await ListingsAPI.post("/public/hosting/request-otp", hostingData);
    return response.data;
  } catch (error) {
    if (error.response?.status === 404) {
      try {
        const fallback = await ListingsAPI.post("/public/otp/request", hostingData);
        return fallback.data;
      } catch (fbErr) {
        throw fbErr;
      }
    }
    console.error("❌ Error requesting Hosting OTP:", error);
    throw error;
  }
};

// Verify Hosting OTP
export const verifyHostingOtp = async (sessionId, otp) => {
  try {
    const response = await ListingsAPI.post("/public/hosting/verify-otp", { sessionId, otp });
    return response.data;
  } catch (error) {
    if (error.response?.status === 404) {
      try {
        const fallback = await ListingsAPI.post("/public/otp/verify", { sessionId, otp });
        return fallback.data;
      } catch (fbErr) {
        throw fbErr;
      }
    }
    console.error("❌ Error verifying Hosting OTP:", error);
    throw error;
  }
};

// Resend Hosting OTP
export const resendHostingOtp = async (sessionId) => {
  try {
    const response = await ListingsAPI.post("/public/hosting/resend-otp", { sessionId });
    return response.data;
  } catch (error) {
    if (error.response?.status === 404) {
      try {
        const fallback = await ListingsAPI.post("/public/otp/resend", { sessionId });
        return fallback.data;
      } catch (fbErr) {
        throw fbErr;
      }
    }
    console.error("❌ Error resending Hosting OTP:", error);
    throw error;
  }
};

// Google OAuth login
export const loginWithGoogle = async (idToken, dateOfBirth = "", avatarUrl = "") => {
  try {
    const url = "/customers/auth/google";
    const requestData = { idToken, dateOfBirth, avatarUrl };
    const baseURL = getApiBaseURL();
    const fullURL = baseURL === "/api"
      ? `${window.location.origin}${baseURL}${url}`
      : `${baseURL}${url}`;

    // console.log("📤 Making Google login request:");
    // console.log("  - Base URL:", baseURL);
    // console.log("  - Endpoint:", url);
    // console.log("  - Full URL:", fullURL);
    // console.log("  - Request data:", { idToken: idToken ? `${idToken.substring(0, 20)}...` : "null" });
    // console.log("  - Check Network tab for: POST", fullURL);

    const response = await ListingsAPI.post(url, requestData);

    // console.log("✅ Google login successful:");
    // console.log("  - Status:", response.status);
    // console.log("  - Response data:", response.data);
    // console.log("  - Full response:", response);
    return response.data;
  } catch (error) {
    console.error("❌ Error with Google login:");
    console.error("  - Error message:", error.message);
    console.error("  - Status:", error.response?.status);
    console.error("  - Response data:", error.response?.data);
    console.error("  - Full error:", error);
    console.error("  - Check Network tab for failed request");
    throw error;
  }
};

// Complete Customer Profile
export const completeCustomerProfile = async (profileData, token = null) => {
  try {
    const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
    const response = await ListingsAPI.put("/customers/auth/complete-profile", profileData, config);
    return response.data;
  } catch (error) {
    console.error("Error completing customer profile:", error);
    throw error;
  }
};

// ✅ Customer Profile API functions
export const getCustomerProfile = async () => {
  try {
    const response = await ListingsAPI.get("/customers/auth/me");
    return response.data;
  } catch (error) {
    console.error("❌ Error fetching customer profile:", error.response?.data || error.message);
    throw error;
  }
};

export const updateCustomerProfile = async (profileData) => {
  try {
    const response = await ListingsAPI.put("/customers/auth/me", profileData);
    return response.data;
  } catch (error) {
    console.error("❌ Error updating customer profile:", error.response?.data || error.message);
    throw error;
  }
};

// Image upload for avatar
export const uploadCustomerAvatar = async (file, options = {}) => {
  const { hasExistingAvatar = false } = options;
  const formData = new FormData();
  formData.append("avatar", file);

  const config = {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  };

  try {
    if (hasExistingAvatar) {
      const response = await ListingsAPI.put("/customers/auth/me/avatar", formData, config);
      return response.data;
    }

    try {
      const response = await ListingsAPI.post("/customers/auth/me/avatar", formData, config);
      return response.data;
    } catch (postError) {
      console.warn("⚠️ POST avatar upload failed, retrying with PUT:", postError.response?.data || postError.message);
      const response = await ListingsAPI.put("/customers/auth/me/avatar", formData, config);
      return response.data;
    }
  } catch (error) {
    console.error("❌ Error uploading customer avatar:", error.response?.data || error.message);
    throw error;
  }
};

const VALID_WISHLIST_ITEM_TYPES = new Set(["listing", "event", "stay", "place", "food"]);

export const normalizeWishlistItemType = (itemType) => {
  const normalized = String(itemType || "").trim().toLowerCase();
  if (normalized === "experience" || normalized === "experiences") {
    return "listing";
  }
  return VALID_WISHLIST_ITEM_TYPES.has(normalized) ? normalized : null;
};

export const isSupportedWishlistItemType = (itemType) => (
  Boolean(normalizeWishlistItemType(itemType))
);

export const getCustomerWishlistItems = async () => {
  try {
    const response = await ListingsAPI.get("/customers/wishlist/items");
    return Array.isArray(response?.data?.items) ? response.data.items : [];
  } catch (error) {
    console.error("Error fetching wishlist items:", error);
    throw error;
  }
};

export const getSupportGuest = async () => {
  try {
    const response = await ListingsAPI.get("/public/support/guest");
    return response.data;
  } catch (error) {
    console.error("❌ Error fetching support guest data:", error);
    throw error;
  }
};

export const createSupportTicket = async (payload) => {
  try {
    const formData = new FormData();

    Object.entries(payload || {}).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") return;

      if (key === "attachments") {
        if (Array.isArray(value)) {
          value.forEach((file) => {
            if (file instanceof File) {
              formData.append("attachments", file);
            }
          });
        }
        return;
      }

      formData.append(key, value);
    });

    const response = await ListingsAPI.post("/public/support/tickets", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  } catch (error) {
    console.error("Error creating support ticket:", error.response?.data || error.message);
    throw error;
  }
};

export const getCustomerSupportTickets = async () => {
  try {
    const response = await ListingsAPI.get("/customers/support/tickets");
    return Array.isArray(response?.data) ? response.data : [];
  } catch (error) {
    console.error("Error fetching customer support tickets:", error.response?.data || error.message);
    throw error;
  }
};

export const getCustomerSupportTicketDetails = async (ticketId) => {
  try {
    const response = await ListingsAPI.get(`/customers/support/tickets/${encodeURIComponent(ticketId)}`);
    return response?.data || null;
  } catch (error) {
    console.error("Error fetching customer support ticket details:", error.response?.data || error.message);
    throw error;
  }
};

export const downloadCustomerSupportTicketAttachment = async (ticketId, attachmentId) => {
  try {
    const response = await ListingsAPI.get(
      `/customers/support/tickets/${encodeURIComponent(ticketId)}/attachments/${attachmentId}`,
      { responseType: "blob" }
    );
    return response;
  } catch (error) {
    console.error("Error downloading customer support ticket attachment:", error.response?.data || error.message);
    throw error;
  }
};

export const getCustomerWishlistStatus = async (itemType, itemId) => {
  const normalizedType = normalizeWishlistItemType(itemType);
  if (!normalizedType || itemId == null || itemId === "") {
    return { saved: false };
  }

  try {
    const response = await ListingsAPI.get("/customers/wishlist/status", {
      params: {
        itemType: normalizedType,
        itemId,
      },
    });
    return {
      saved: Boolean(response?.data?.saved),
    };
  } catch (error) {
    console.error("Failed to fetch wishlist status:", error.response?.data || error.message);
    throw error;
  }
};

export const saveCustomerWishlistItem = async (itemType, itemId) => {
  const normalizedType = normalizeWishlistItemType(itemType);
  if (!normalizedType || itemId == null || itemId === "") {
    throw new Error("Invalid wishlist item");
  }

  try {
    const response = await ListingsAPI.post("/customers/wishlist/items", {
      itemType: normalizedType,
      itemId,
    });
    return response.data;
  } catch (error) {
    console.error("Failed to save wishlist item:", error.response?.data || error.message);
    throw error;
  }
};

export const removeCustomerWishlistItem = async (itemType, itemId) => {
  const normalizedType = normalizeWishlistItemType(itemType);
  if (!normalizedType || itemId == null || itemId === "") {
    throw new Error("Invalid wishlist item");
  }

  try {
    const response = await ListingsAPI.delete(
      `/customers/wishlist/items/${encodeURIComponent(normalizedType)}/${encodeURIComponent(itemId)}`
    );
    return response.data;
  } catch (error) {
    console.error("Failed to remove wishlist item:", error.response?.data || error.message);
    throw error;
  }
};

// Get billing configuration for a listing
export const getBillingConfiguration = async (listingId) => {
  try {
    // Validate parameter
    if (!listingId) {
      throw new Error("listingId is required");
    }

    // Ensure listingId is a string (URL parameter)
    // Try to convert to number first, then string to ensure it's valid
    const listingIdNum = Number(listingId);
    const listingIdStr = (!isNaN(listingIdNum) && listingIdNum > 0) ? String(listingIdNum) : String(listingId);

    // Final validation
    if (!listingIdStr || listingIdStr === "undefined" || listingIdStr === "null" || listingIdStr === "NaN") {
      throw new Error(`Invalid listingId: ${listingId} (converted to: ${listingIdStr})`);
    }

    const billingConfigUrl = `/public/listings/${listingIdStr}/billing-configuration`;
    // console.log("Fetching public billing configuration:", {
    //   listingId: listingIdStr,
    //   url: billingConfigUrl
    // });
    const response = await ListingsAPI.get(billingConfigUrl);
    // console.log("✅ Billing configuration fetched:", response.data);
    return response.data;
  } catch (error) {
    const errorDetails = {
      listingId,
      status: error.response?.status,
      statusText: error.response?.statusText,
      errorMessage: error.message,
      responseData: error.response?.data
    };

    console.error("❌ Error fetching billing configuration:", errorDetails);

    // If it's a 400 error, log more details
    if (error.response?.status === 400) {
      console.error("❌ 400 Bad Request Details:", {
        url: `/public/listings/${listingId}/billing-configuration`,
        response: error.response?.data,
        message: error.response?.data?.message || error.message
      });
    }

    throw error;
  }
};

// Get availability for a listing slot
export const getAvailability = async (listingId, startDate, endDate, slotId = null) => {
  try {
    if (!listingId || !startDate || !endDate) {
      throw new Error(`Missing required parameters: listingId=${listingId}, startDate=${startDate}, endDate=${endDate}`);
    }

    const params = {
      startDate,
      endDate,
    };

    if (slotId != null && slotId !== "") {
      params.slotId = String(slotId);
    }

    const response = await ListingsAPI.get(`/public/listings/${listingId}/availability`, {
      params,
    });

    return response.data;
  } catch (error) {
    console.error("❌ Error fetching availability:", {
      listingId,
      startDate,
      endDate,
      slotId,
      error: error.response?.data || error.message
    });
    throw error;
  }
};

// Preview price for an order
export const previewOrderPrice = async (payload) => {
  try {
    console.log("📤 [preview-price API] Request payload:", JSON.stringify(payload, null, 2));
    const response = await ListingsAPI.post("/orders/preview-price", payload);
    console.log("✅ [preview-price API] Response data:", JSON.stringify(response.data, null, 2));
    return response.data;
  } catch (error) {
    console.error("❌ [preview-price API] Error previewing price:", {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      requestData: payload,
    });
    throw error;
  }
};

// Create an order
export const createOrder = async (orderData) => {
  try {
    //console.log("📤 Creating order with data:", JSON.stringify(orderData, null, 2));
    const response = await ListingsAPI.post("/orders", orderData);
    //console.log("✅ Order created successfully:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ Error creating order:", {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      requestData: orderData
    });

    // Log detailed error information for 400 errors
    if (error.response?.status === 400) {
      console.error("❌ 400 Bad Request Details:", {
        url: "/orders",
        requestData: orderData,
        errorResponse: error.response?.data,
        errorMessage: error.response?.data?.message || error.response?.data?.error || "Bad Request"
      });
    }

    throw error;
  }
};

// Initialize Razorpay payment for an order
export const initializePayment = async (orderId) => {
  try {
    // console.log(`📤 Initializing payment for order: ${orderId}`);
    const response = await ListingsAPI.post(`/orders/${orderId}/initialize-payment`);
    //console.log("✅ Payment initialized successfully:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ Error initializing payment:", {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data,
    });
    throw error;
  }
};

export const finalizeFreeEvent = async (orderId) => {
  try {
    const response = await ListingsAPI.post(`/orders/${orderId}/finalize-free-event`);
    return response.data;
  } catch (error) {
    console.error("❌ Error finalizing free event:", {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data,
    });
    throw error;
  }
};
//test
export const createEventOrder = async (orderData) => {
  try {
    //console.log("📤 Creating event order with data:", JSON.stringify(orderData, null, 2));
    const response = await ListingsAPI.post("/orders/event", orderData);
    //console.log("✅ Event order created successfully:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ Error creating event order:", {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      requestData: orderData
    });

    // Log detailed error information for 400 errors
    if (error.response?.status === 400) {
      console.error("❌ 400 Bad Request Details:", {
        url: "/event-orders",
        requestData: orderData,
        errorResponse: error.response?.data,
        errorMessage: error.response?.data?.message || error.response?.data?.error || "Bad Request"
      });
    }

    throw error;
  }
};

export const precheckEventOrder = async (precheckData) => {
  try {
    // console.log("Creating event precheck with data:", JSON.stringify(precheckData, null, 2));
    const response = await ListingsAPI.post("/orders/event/precheck", precheckData);
    // console.log("Event precheck success:", response.data);
    return response.data;
  } catch (error) {
    console.error("Error during event precheck:", {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      requestData: precheckData
    });
    throw error;
  }
};

export const formatEventPrecheckErrorMessage = (precheckRes) => {
  if (!precheckRes) return {
    title: "Booking Unavailable",
    message: "Unable to proceed with this booking right now.",
    reason: "Please check availability or choose another date/slot.",
    ctaLabel: "Change Date/Slot"
  };

  const precheckResults = Array.isArray(precheckRes?.results) ? precheckRes.results : [];
  const firstFailure = precheckResults.find((item) => item?.canBook === false || item?.failureReason) || precheckResults[0];

  if (firstFailure) {
    const {
      ticketTypeName,
      maxPerBooking,
      alreadyBookedQuantity,
      requestedQuantity,
      remainingAllowedQuantity,
      failureReason,
    } = firstFailure;

    const ticketNameStr = ticketTypeName ? ` (${ticketTypeName})` : "";
    const bookedCount = Number(alreadyBookedQuantity || 0);
    const remainingCount = remainingAllowedQuantity !== undefined && remainingAllowedQuantity !== null
      ? Number(remainingAllowedQuantity)
      : null;
    const requestedCount = Number(requestedQuantity || 0);
    const maxLimit = Number(maxPerBooking || 0);

    // Case 1: Customer limit exceeded (MAX_PER_CUSTOMER_EXCEEDED)
    if (failureReason === "MAX_PER_CUSTOMER_EXCEEDED") {
      if (remainingCount !== null && remainingCount > 0) {
        return {
          title: "Booking Limit Reached",
          message: `You have already booked ${bookedCount} ${bookedCount === 1 ? "seat" : "seats"}${ticketNameStr}. Only ${remainingCount} more ${remainingCount === 1 ? "seat is" : "seats are"} available for you${maxLimit > 0 ? ` (max ${maxLimit} allowed per customer)` : ""}.`,
          reason: "Please reduce your seat quantity or choose another date/slot.",
          ctaLabel: "Change Date/Slot"
        };
      }
      return {
        title: "Booking Limit Reached",
        message: `You have already booked ${bookedCount} ${bookedCount === 1 ? "seat" : "seats"}${ticketNameStr}${maxLimit > 0 ? ` (maximum limit of ${maxLimit} reached)` : ""}. No more seats are available for you on this slot.`,
        reason: "Please change the date or slot to book additional seats.",
        ctaLabel: "Change Date"
      };
    }

    // Case 2: Insufficient availability / Capacity exceeded for the event
    if (
      failureReason === "INSUFFICIENT_AVAILABILITY" ||
      failureReason === "CAPACITY_EXCEEDED" ||
      failureReason === "INSUFFICIENT_QUANTITY" ||
      failureReason === "INSUFFICIENT_SEATS" ||
      failureReason === "NOT_ENOUGH_SEATS"
    ) {
      const requestedText = requestedCount > 0 ? ` for the requested ${requestedCount} ${requestedCount === 1 ? "ticket" : "tickets"}` : "";
      return {
        title: "Insufficient Tickets Available",
        message: `There are not enough tickets available for this event${ticketNameStr}${requestedText}.`,
        reason: "Please reduce the number of tickets or choose another date/slot.",
        ctaLabel: "Change Date/Slot"
      };
    }

    // Case 3: Sold out or remaining = 0
    if (failureReason === "SOLD_OUT" || remainingCount === 0) {
      return {
        title: "Slot Full",
        message: `This slot is already fully booked${ticketNameStr}.`,
        reason: "No seats are currently available. Please change the date or slot.",
        ctaLabel: "Change Date"
      };
    }

    // Case 4: Max per booking exceeded
    if (failureReason === "MAX_PER_BOOKING_EXCEEDED") {
      return {
        title: "Maximum Limit Exceeded",
        message: `The maximum allowed is ${maxLimit || 5} ${maxLimit === 1 ? "seat" : "seats"} per booking${ticketNameStr}.`,
        reason: "Please reduce your guest count or select another slot.",
        ctaLabel: "Adjust Quantity"
      };
    }

    // Fallback if remainingAllowedQuantity is provided and less than requested
    if (remainingCount !== null && remainingCount < requestedCount) {
      if (remainingCount === 0) {
        return {
          title: "Seats Unavailable",
          message: `No seats are available for this slot${ticketNameStr}.`,
          reason: "Please change the date or slot.",
          ctaLabel: "Change Date"
        };
      }
      return {
        title: "Limited Seats Available",
        message: `Only ${remainingCount} ${remainingCount === 1 ? "seat is" : "seats are"} available${ticketNameStr} for this slot.`,
        reason: "Please reduce your guest count or change the date/slot.",
        ctaLabel: "Change Date/Slot"
      };
    }

    // If failureReason is already a human readable message
    if (failureReason && typeof failureReason === "string" && !/^[A-Z0-9_]+$/.test(failureReason)) {
      return {
        title: "Booking Notice",
        message: failureReason,
        reason: "Please update your selection or change the date.",
        ctaLabel: "Change Date"
      };
    }
  }

  const genericMsg = precheckRes?.message && typeof precheckRes.message === "string" && !/^[A-Z0-9_]+$/.test(precheckRes.message)
    ? precheckRes.message
    : "Unable to proceed with this booking right now. Please change the date or slot.";

  return {
    title: "Booking Notice",
    message: genericMsg,
    reason: "Please update your selection or choose another date/slot.",
    ctaLabel: "Change Date"
  };
};

export const getEventSlotAvailability = async (eventId) => {
  try {
    if (!eventId) {
      throw new Error("eventId is required");
    }

    const response = await ListingsAPI.get(`/events/${eventId}/slot-availability`);
    //console.log("Event slot availability fetched:", response.data);
    return response.data;
  } catch (error) {
    console.error("Error fetching event slot availability:", error.response?.data || error.message);
    throw error;
  }
};

// Get slots for a listing
export const getListingSlots = async (listingId, startDate, endDate) => {
  try {
    // Validate parameters
    if (!listingId) {
      throw new Error("listingId is required");
    }
    if (!startDate || endDate === undefined) {
      throw new Error("startDate is required and endDate must be provided");
    }

    // Validate date format (YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    const serializedEndDate = endDate === null ? "null" : endDate;
    if (!dateRegex.test(startDate) || (endDate !== null && !dateRegex.test(endDate))) {
      throw new Error(`Invalid date format. Expected YYYY-MM-DD, got startDate=${startDate}, endDate=${endDate}`);
    }

    // Ensure listingId is a string (URL parameter)
    // Try to convert to number first, then string to ensure it's valid
    const listingIdNum = Number(listingId);
    const listingIdStr = (!isNaN(listingIdNum) && listingIdNum > 0) ? String(listingIdNum) : String(listingId);

    // Final validation
    if (!listingIdStr || listingIdStr === "undefined" || listingIdStr === "null" || listingIdStr === "NaN") {
      throw new Error(`Invalid listingId: ${listingId} (converted to: ${listingIdStr})`);
    }

    const response = await ListingsAPI.get(`/public/listings/${listingIdStr}/slots`, {
      params: {
        startDate: startDate, // Format: YYYY-MM-DD
        endDate: serializedEndDate, // Format: YYYY-MM-DD or literal null
      },
    });

    // console.log("✅ Slots API Response:", {
    //   url: `/public/listings/${listingIdStr}/slots`,
    //   params: { startDate, endDate: serializedEndDate },
    //   data: response.data
    // });

    return response.data;
  } catch (error) {
    const errorDetails = {
      listingId,
      startDate,
      endDate,
      status: error.response?.status,
      statusText: error.response?.statusText,
      errorMessage: error.message,
      responseData: error.response?.data,
      responseHeaders: error.response?.headers
    };

    console.error("❌ Error fetching slots:", errorDetails);

    // If it's a 400 error, log more details
    if (error.response?.status === 400) {
      console.error("❌ 400 Bad Request Details:", {
        url: `/public/listings/${listingId}/slots`,
        requestParams: { startDate, endDate },
        response: error.response?.data,
        message: error.response?.data?.message || error.message
      });
    }

    throw error;
  }
};

// Get order details by ID
export const getOrderDetails = async (orderId) => {
  try {
    // Validate parameter
    if (!orderId) {
      throw new Error("orderId is required");
    }

    // Ensure orderId is a string (URL parameter)
    const orderIdNum = Number(orderId);
    const orderIdStr = (!isNaN(orderIdNum) && orderIdNum > 0) ? String(orderIdNum) : String(orderId);

    const response = await OrdersAPI.get(`/orders/${orderIdStr}`, {
      params: { _t: Date.now() }
    });
    const payload = response.data;
    // console.log("✅ Order details fetched (raw):", payload);

    // Return the full response object which contains: order, addons, guestAnswers, history
    // The response structure is:
    // {
    //   order: { ... },
    //   addons: [],
    //   guestAnswers: [],
    //   history: []
    // }
    if (payload && typeof payload === "object") {
      payload.paymentSession = normalizeOrderPaymentSession(payload, { orderId: orderIdStr });
      // Return the full payload which contains order and related data
      return payload;
    }

    return payload;
  } catch (error) {
    console.error("❌ Error fetching order details:", error.response?.data || error.message);
    throw error;
  }
};

export const getEventOrderDetails = async (orderId) => {
  try {
    // Validate parameter
    if (!orderId) {
      throw new Error("orderId is required");
    }

    // Ensure orderId is a string (URL parameter)
    const orderIdNum = Number(orderId);
    const orderIdStr = (!isNaN(orderIdNum) && orderIdNum > 0) ? String(orderIdNum) : String(orderId);

    // Prefer Swagger endpoint: GET /api/orders/{orderId}/event-details
    // Keep fallback to legacy endpoint for compatibility.
    let response;
    try {
      response = await ListingsAPI.get(`/orders/${orderIdStr}/event-details`);
    } catch (err) {
      response = await ListingsAPI.get(`/event-orders/${orderIdStr}`);
    }

    const payload = response.data;
    //console.log("✅ Event order details fetched (raw):", payload);

    // Normalize common wrappers
    if (payload && typeof payload === "object") {
      return payload;
    }
    return payload;
  } catch (error) {
    console.error("❌ Error fetching event order details:", error.response?.data || error.message);
    throw error;
  }
};

export const validateExperienceOrEventOrder = async (orderId) => {
  try {
    if (!orderId) {
      throw new Error("orderId is required");
    }

    const orderIdNum = Number(orderId);
    const orderIdStr = (!isNaN(orderIdNum) && orderIdNum > 0) ? String(orderIdNum) : String(orderId);

    const response = await OrdersAPI.post(`/orders/${orderIdStr}/validate-experience-event`);
    return response.data;
  } catch (error) {
    console.error("Error validating experience/event order:", error.response?.data || error.message);
    throw error;
  }
};

export const validateStayOrder = async (orderId) => {
  try {
    if (!orderId) {
      throw new Error("orderId is required");
    }

    const orderIdNum = Number(orderId);
    const orderIdStr = (!isNaN(orderIdNum) && orderIdNum > 0) ? String(orderIdNum) : String(orderId);

    const response = await OrdersAPI.post(`/orders/${orderIdStr}/validate-stay`);
    return response.data;
  } catch (error) {
    console.error("Error validating stay order:", error.response?.data || error.message);
    throw error;
  }
};

export const getEventDetails = async (eventId) => {
  try {
    // Validate parameter
    if (!eventId) {
      throw new Error("eventId is required");
    }

    // Ensure eventId is a string (URL parameter)
    const eventIdNum = Number(eventId);
    const eventIdStr = (!isNaN(eventIdNum) && eventIdNum > 0) ? String(eventIdNum) : String(eventId);

    // Prefer the public route first to avoid 403 Forbidden console errors for non-admins
    // Keep fallback to the base route for compatibility if needed.
    const primaryUrl = `/events/${eventIdStr}/public`;
    const fallbackUrl = `/events/${eventIdStr}`;

    let response;
    try {
      response = await ListingsAPI.get(primaryUrl);
    } catch (err) {
      response = await ListingsAPI.get(fallbackUrl);
    }
    const payload = response.data;
    //console.log("✅ Event details fetched (raw):", payload);

    // Backend may wrap the event in an envelope shape like { event: {...} }
    // Unwrap so callers receive the actual event object.
    const unwrapped =
      (payload && typeof payload === "object" &&
        (payload.event || payload.data?.event || payload.data || payload.result)) ||
      payload;

    if (unwrapped && typeof unwrapped === "object" && unwrapped.event) {
      return unwrapped.event;
    }
    return unwrapped;
  } catch (error) {
    console.error("❌ Error fetching event details:", error.response?.data || error.message);
    throw error;
  }
};

export const getEventAddons = async (eventId) => {
  try {
    if (!eventId) throw new Error("eventId is required");
    const eventIdNum = Number(eventId);
    const eventIdStr = (!isNaN(eventIdNum) && eventIdNum > 0) ? String(eventIdNum) : String(eventId);
    const response = await ListingsAPI.get(`/events/${eventIdStr}/public-addons`);
    const payload = response.data;
    //console.log("✅ Event addons fetched (raw):", payload);
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.addons)) return payload.addons;
    if (Array.isArray(payload?.assignments)) return payload.assignments;
    return [];
  } catch (error) {
    console.error("❌ Error fetching event addons:", error.response?.data || error.message);
    return [];
  }
};

// Get completed and expired orders count
export const getCompleteExpiredOrders = async () => {
  try {
    // The interceptor will automatically add JWT token
    const response = await ListingsAPI.get("/orders/complete-expired");
    const payload = response.data;
    // console.log("✅ Completed/expired orders count fetched (raw):", payload);

    // Return the full response object which contains completedCount
    if (payload && typeof payload === "object") {
      return payload;
    }

    // Fallback to empty object
    return { completedCount: 0 };
  } catch (error) {
    // This is a non-critical endpoint - handle all errors gracefully
    // The interceptor has already suppressed error logging for 500 errors

    // For 500 errors, silently return default
    if (error.response?.status === 500) {
      return { completedCount: 0 };
    }

    // For other errors, log a brief warning (not error)
    console.warn("⚠️ Error fetching completed/expired orders count (non-blocking):", {
      status: error.response?.status,
      message: error.response?.data?.error || error.response?.data?.message || error.message,
    });

    // Return default object on any error to ensure page can load
    return { completedCount: 0 };
  }
};

// Get completed orders with pagination
export const getCompletedOrders = async (page = 1, limit = 20) => {
  try {
    // The interceptor will automatically add JWT token
    const response = await ListingsAPI.get("/orders", {
      params: {
        orderStatus: "COMPLETED",
        page,
        limit,
      },
    });
    const payload = response.data;
    //console.log("✅ Completed orders fetched (raw):", payload);

    // If payload is already an array - return it
    if (Array.isArray(payload)) return payload;

    // If payload is an object, try common array properties
    if (payload && typeof payload === "object") {
      if (Array.isArray(payload.data)) return payload.data;
      if (Array.isArray(payload.items)) return payload.items;
      if (Array.isArray(payload.orders)) return payload.orders;
    }

    // Fallback to empty array
    return [];
  } catch (error) {
    console.error("❌ Error fetching completed orders:", {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status,
      url: error.config?.url,
    });

    // Return empty array on error
    return [];
  }
};

const REVIEW_SUBMIT_TIMEOUT_MS = 15000;

const isTransientReviewSubmitError = (error) => {
  if (!error) return false;
  const code = String(error?.code || "").toUpperCase();
  const message = String(error?.message || "").toLowerCase();
  const hasNoHttpResponse = !error?.response;

  if (code === "ECONNABORTED" || code === "ERR_NETWORK" || code === "ERR_CANCELED") return true;
  if (hasNoHttpResponse) return true;
  if (message.includes("network error")) return true;
  if (message.includes("failed to fetch")) return true;
  if (message.includes("timeout")) return true;
  if (message.includes("aborted")) return true;
  return false;
};

// Submit a review for an order
export const submitOrderReview = async (orderId, reviewData, requestConfig = {}) => {
  try {
    // Validate parameters
    if (!orderId) {
      throw new Error("orderId is required");
    }
    if (!reviewData || !reviewData.rating) {
      throw new Error("rating is required in reviewData");
    }

    // Ensure orderId is a number
    const orderIdNum = Number(orderId);
    if (isNaN(orderIdNum) || orderIdNum <= 0) {
      throw new Error("Invalid orderId");
    }

    // Validate rating is between 1 and 5
    const rating = Number(reviewData.rating);
    if (isNaN(rating) || rating < 1 || rating > 5) {
      throw new Error("Rating must be between 1 and 5");
    }

    // Use the new /reviews endpoint with the specified request body format
    // Include listingId and customerId if provided (backend may require them)
    const requestBody = {
      orderId: orderIdNum,
      rating: rating,
      comment: reviewData.comment || "",
    };

    // Add optional fields if provided - allow strings/UUIDs as well as numbers
    if (reviewData.listingId) {
      requestBody.listingId = reviewData.listingId;
    }
    if (reviewData.eventId) {
      requestBody.eventId = reviewData.eventId;
    }
    if (reviewData.stayId) {
      requestBody.stayId = reviewData.stayId;
    }
    if (reviewData.customerId) {
      requestBody.customerId = reviewData.customerId;
    }

    // console.log("Submitting review with request body:", requestBody);

    const submitOnce = () => ListingsAPI.post(
      `/reviews`,
      requestBody,
      { timeout: REVIEW_SUBMIT_TIMEOUT_MS, ...requestConfig }
    );

    let response;
    try {
      response = await submitOnce();
    } catch (firstError) {
      if (!isTransientReviewSubmitError(firstError)) {
        throw firstError;
      }
      response = await submitOnce();
    }

    //console.log("Review submitted successfully:", response.data);
    return response.data;
  } catch (error) {
    if (isTransientReviewSubmitError(error)) {
      const connectionError = new Error("Connection lost while submitting. Please retry.");
      connectionError.code = error?.code;
      connectionError.isTransient = true;
      connectionError.originalError = error;
      throw connectionError;
    }

    const friendlyMessage = getReviewErrorMessage(error);
    error.userFriendlyMessage = friendlyMessage;
    if (!error.message || error.message.toLowerCase().includes("status code")) {
      error.message = friendlyMessage;
    }

    console.error("Error submitting review:", error.response?.data || error.message);
    console.error("Full error object:", {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status,
      statusText: error.response?.statusText,
    });
    throw error;
  }
};

/**
 * Extracts a user-friendly error message from a review submission error,
 * including business error codes and backend error messages.
 */
export const getReviewErrorMessage = (err, defaultMsg = "Failed to submit review. Please try again.") => {
  if (!err) return defaultMsg;
  const rawErrorMsg = typeof err === "string" ? err : (err?.response?.data?.message || err?.response?.data?.error || err?.message || "");
  const isExpired = /invalid\s*(or)?\s*expired\s*token|token\s*(has\s*)?expired|expired\s*token|invalid\s*token|jwt\s*expired|jwt\s*malformed|unauthorized|session\s*expired/i.test(rawErrorMsg);

  if (isExpired || err?.response?.status === 401) {
    return "Your session has expired. Please log in again to continue.";
  }
  if (typeof err === "string") return err;

  const data = err.response?.data;

  if (data) {
    if (typeof data === "string") {
      const trimmed = data.trim();
      if (trimmed && !trimmed.startsWith("<")) {
        return trimmed;
      }
    } else if (typeof data === "object") {
      let code = data.code || (typeof data.error === "object" ? data.error?.code : null);
      let errorText =
        (typeof data.error === "string" ? data.error : null) ||
        data.message ||
        data.details ||
        data.detail ||
        (typeof data.error === "object" ? (data.error?.message || data.error?.detail) : null);

      if (code && typeof code !== "string") {
        code = String(code);
      }

      const isNumericCode = code && /^\d+$/.test(code);

      if (errorText && code && !isNumericCode && String(errorText).trim().toLowerCase() !== String(code).trim().toLowerCase()) {
        return `${errorText} (Code: ${code})`;
      }

      if (errorText) {
        return String(errorText);
      }

      if (code && !isNumericCode) {
        const readableCode = code
          .replace(/_/g, " ")
          .toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase());
        return `${readableCode} (Code: ${code})`;
      }
    }
  }

  const status = err.response?.status;
  if (status === 409) {
    return "You've already reviewed this order.";
  }
  if (status === 403) {
    return "You are not authorized to submit a review for this booking.";
  }

  if (err.message && !err.message.toLowerCase().includes("status code")) {
    return err.message;
  }

  return defaultMsg;
};

// Get reviews for a listing
export const getListingReviews = async (listingId) => {
  try {
    if (!listingId) {
      throw new Error("listingId is required");
    }

    const listingIdNum = Number(listingId);
    const listingIdStr = (!isNaN(listingIdNum) && listingIdNum > 0) ? String(listingIdNum) : String(listingId);

    const response = await ListingsAPI.get(`/reviews/listing/${listingIdStr}`);
    //console.log(`✅ Reviews fetched for listing ${listingIdStr}:`, response.data);
    return response.data;
  } catch (error) {
    console.error(`❌ Error fetching reviews for listing ${listingId}:`, error.response?.data || error.message);
    throw error;
  }
};

// Get user's reviews
export const getMyReviews = async () => {
  try {
    const response = await ListingsAPI.get(`/reviews/my-reviews`);
    //console.log("✅ Fetched user reviews:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ Error fetching user reviews:", error.response?.data || error.message);
    throw error;
  }
};

// Get eligible bookings (completed orders without reviews)
export const getEligibleBookings = async () => {
  try {
    const token = localStorage.getItem("jwtToken");
    if (!token) return [];

    const response = await ListingsAPI.get(`/reviews/eligible-bookings`);
    const payload = response.data;
    if (Array.isArray(payload)) return payload;
    if (payload && typeof payload === "object") {
      if (Array.isArray(payload.data)) return payload.data;
      if (Array.isArray(payload.items)) return payload.items;
    }
    return [];
  } catch (error) {
    if (error.response?.status !== 401) {
      console.error("❌ Error fetching eligible bookings:", error.response?.data || error.message);
    }
    throw error;
  }
};

// Admin API (requires Admin JWT in localStorage as "adminToken")
export const AdminAPI = axios.create({
  baseURL: getApiBaseURL(),
  headers: { "Content-Type": "application/json" },
});

AdminAPI.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("adminToken");
    if (token) {
      config.headers = config.headers || {};
      config.headers["Authorization"] = `Bearer ${token}`;
    }
  }
  return config;
});

AdminAPI.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.warn("⚠️ Admin API: Unauthorized (invalid or missing admin token)");
    }
    return Promise.reject(error);
  }
);

// Get homepage hero data
export const getHomepageHero = async () => {
  try {
    const response = await ListingsAPI.get("/homepage/hero");
    const payload = response.data;
    // console.log("✅ Homepage hero fetched (raw):", payload);

    if (Array.isArray(payload)) return payload;
    if (payload && typeof payload === "object") {
      if (Array.isArray(payload.data)) return payload.data;
      if (Array.isArray(payload.items)) return payload.items;
      if (Array.isArray(payload.hero)) return payload.hero;
    }
    return [];
  } catch (error) {
    console.error("❌ Error fetching homepage hero:", error.response?.data || error.message);
    throw error;
  }
};

// Get homepage sections (requires businessInterestId: 1=Experience, 2=Events)
export const getHomepageSections = async (businessInterestId) => {
  try {
    if (!businessInterestId) {
      throw new Error("businessInterestId is required");
    }

    const response = await ListingsAPI.get("/public/homepage-sections", {
      params: { businessInterestId, _ts: Date.now() },
      headers: {
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
      },
    });
    const payload = response.data;
    //console.log("✅ Homepage sections fetched (businessInterestId=" + businessInterestId + "):", payload);

    if (Array.isArray(payload)) return payload;
    if (payload && typeof payload === "object") {
      if (Array.isArray(payload.data)) return payload.data;
      if (Array.isArray(payload.sections)) return payload.sections;
    }
    return [];
  } catch (error) {
    console.error("❌ Error fetching homepage sections:", error.response?.data || error.message);
    throw error;
  }
};

// Get listings for a specific homepage section
export const getHomepageSectionListings = async (sectionId, limit = 12, offset = 0) => {
  try {
    if (!sectionId) {
      throw new Error("sectionId is required");
    }

    const response = await ListingsAPI.get(`/public/homepage-sections/${sectionId}/listings`, {
      params: { limit, offset, _ts: Date.now() },
      headers: {
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
      },
    });
    const payload = response.data;
    //console.log(`✅ Section ${sectionId} listings fetched (raw):`, payload);

    return payload; // Return the full response object with section info and listings
  } catch (error) {
    console.error(`❌ Error fetching section ${sectionId} listings:`, error.response?.data || error.message);
    throw error;
  }
};

export const getEventListings = async (limit = 12, offset = 0, sortBy = "newest") => {
  try {
    const response = await ListingsAPI.get(`/public/events`, {
      params: { limit, offset, sortBy },
    });
    const payload = response.data;
    //console.log(`✅ Event listings fetched (raw):`, payload);

    let listings = [];
    let totalCount = null;
    let hasMore = null;

    if (Array.isArray(payload)) {
      listings = payload;
    } else if (payload && typeof payload === "object") {
      if (Array.isArray(payload.events)) listings = payload.events;
      else if (Array.isArray(payload.eventListings)) listings = payload.eventListings;
      else if (Array.isArray(payload.data)) listings = payload.data;
      else if (Array.isArray(payload.items)) listings = payload.items;
      else if (Array.isArray(payload.listings)) listings = payload.listings;

      if (payload.totalCount !== undefined) totalCount = payload.totalCount;
      else if (payload.total !== undefined) totalCount = payload.total;
      else if (payload.count !== undefined) totalCount = payload.count;
      else if (payload.pagination?.totalItems !== undefined) totalCount = payload.pagination.totalItems;

      if (payload.hasMore !== undefined) hasMore = payload.hasMore;
      else if (payload.has_more !== undefined) hasMore = payload.has_more;
      else if (payload.pagination?.hasNextPage !== undefined) hasMore = payload.pagination.hasNextPage;
    }

    return { listings, totalCount, hasMore, raw: payload };
  } catch (error) {
    console.error(`❌ Error fetching event listings:`, error.response?.data || error.message);
    throw error;
  }
};

export const getStayListings = async (limit = 20, offset = 0, sortBy = "newest") => {
  try {
    const response = await ListingsAPI.get(`/public/stays`, {
      params: { limit, offset, sortBy },
    });
    const payload = response.data;
    //console.log(`✅ Stay listings fetched (raw):`, payload);

    // Extract section metadata from backend if present
    const section = payload?.section || null;

    let listings = [];
    let totalCount = null;
    let hasMore = null;

    if (Array.isArray(payload)) {
      listings = payload;
    } else if (payload && typeof payload === "object") {
      if (Array.isArray(payload.stays)) listings = payload.stays;
      else if (payload.data && Array.isArray(payload.data.stays)) listings = payload.data.stays;
      else if (Array.isArray(payload.data)) listings = payload.data;
      else if (Array.isArray(payload.items)) listings = payload.items;
      else if (Array.isArray(payload.listings)) listings = payload.listings;

      if (payload.totalCount !== undefined) totalCount = payload.totalCount;
      else if (payload.total !== undefined) totalCount = payload.total;
      else if (payload.count !== undefined) totalCount = payload.count;
      else if (payload.pagination?.totalItems !== undefined) totalCount = payload.pagination.totalItems;

      if (payload.hasMore !== undefined) hasMore = payload.hasMore;
      else if (payload.has_more !== undefined) hasMore = payload.has_more;
      else if (payload.pagination?.hasNextPage !== undefined) hasMore = payload.pagination.hasNextPage;
    }

    return { section, listings, totalCount, hasMore };
  } catch (error) {
    console.error(`❌ Error fetching stay listings:`, error.response?.data || error.message);
    throw error;
  }
};

export const getStayDetails = async (stayId) => {
  try {
    if (!stayId) {
      throw new Error("stayId is required");
    }

    const stayIdNum = Number(stayId);
    const stayIdStr = (!isNaN(stayIdNum) && stayIdNum > 0) ? String(stayIdNum) : String(stayId);

    const response = await ListingsAPI.get(`/public/stays/${stayIdStr}`, {
      params: { _t: Date.now() }
    });
    const payload = response.data;
    //console.log("✅ Stay details fetched (raw):", payload);

    if (payload && typeof payload === "object") {
      if (payload.stay) return payload.stay;
      if (payload.data && typeof payload.data === "object") return payload.data;
    }

    return payload;
  } catch (error) {
    console.error("❌ Error fetching stay details:", error.response?.data || error.message);
    throw error;
  }
};

export const getStayHotelRoomAvailability = async (stayId, checkInDate, checkOutDate) => {
  try {
    if (!stayId) throw new Error("stayId is required");
    if (!checkInDate) throw new Error("checkInDate is required");
    if (!checkOutDate) throw new Error("checkOutDate is required");

    const stayIdNum = Number(stayId);
    const stayIdStr = (!isNaN(stayIdNum) && stayIdNum > 0) ? String(stayIdNum) : String(stayId);

    try {
      const response = await ListingsAPI.get(`/stays/${stayIdStr}/hotel-room-availability`, {
        params: { checkInDate, checkOutDate },
      });
      return response.data;
    } catch (primaryErr) {
      if (primaryErr.response?.status === 404) {
        const response = await ListingsAPI.get(`/stays/${stayIdStr}/room-availability`, {
          params: { checkInDate, checkOutDate },
        });
        return response.data;
      }
      throw primaryErr;
    }
  } catch (error) {
    console.error("❌ Error fetching stay hotel room availability:", error.response?.data || error.message);
    throw error;
  }
};

export const getStayRoomAvailability = getStayHotelRoomAvailability;

export const getStayHostelAvailability = async (stayId, checkInDate, checkOutDate) => {
  try {
    if (!stayId) throw new Error("stayId is required");
    if (!checkInDate) throw new Error("checkInDate is required");
    if (!checkOutDate) throw new Error("checkOutDate is required");

    const stayIdNum = Number(stayId);
    const stayIdStr = (!isNaN(stayIdNum) && stayIdNum > 0) ? String(stayIdNum) : String(stayId);

    try {
      const response = await ListingsAPI.get(`/stays/${stayIdStr}/hostel-availability`, {
        params: { checkInDate, checkOutDate },
      });
      return response.data;
    } catch (primaryErr) {
      if (primaryErr.response?.status === 404) {
        const response = await ListingsAPI.get(`/stays/${stayIdStr}/bed-availability`, {
          params: { checkInDate, checkOutDate },
        });
        return response.data;
      }
      throw primaryErr;
    }
  } catch (error) {
    console.error("❌ Error fetching stay hostel availability:", error.response?.data || error.message);
    throw error;
  }
};

export const getStayBedAvailability = getStayHostelAvailability;

export const getStayHotelRoomPrices = async (stayId, { date, mealPlanCode } = {}) => {
  try {
    if (!stayId) throw new Error("stayId is required");
    const stayIdNum = Number(stayId);
    const stayIdStr = (!isNaN(stayIdNum) && stayIdNum > 0) ? String(stayIdNum) : String(stayId);
    const currentDate = date || moment().format("YYYY-MM-DD");
    const params = { date: currentDate };
    if (mealPlanCode) {
      params.mealPlanCode = mealPlanCode;
    }

    try {
      const response = await ListingsAPI.get(`/public/stays/${stayIdStr}/hotel-room-prices`, {
        params,
      });
      return response.data;
    } catch (primaryErr) {
      if (primaryErr.response?.status === 404) {
        const response = await ListingsAPI.get(`/stays/${stayIdStr}/hotel-room-prices`, {
          params,
        });
        return response.data;
      }
      throw primaryErr;
    }
  } catch (error) {
    console.error("❌ Error fetching stay hotel room prices:", error.response?.data || error.message);
    throw error;
  }
};

export const getStayHostelRoomPrices = async (stayId, { date, mealPlanCode } = {}) => {
  try {
    if (!stayId) throw new Error("stayId is required");
    const stayIdNum = Number(stayId);
    const stayIdStr = (!isNaN(stayIdNum) && stayIdNum > 0) ? String(stayIdNum) : String(stayId);
    const currentDate = date || moment().format("YYYY-MM-DD");
    const params = { date: currentDate };
    if (mealPlanCode) {
      params.mealPlanCode = mealPlanCode;
    }

    try {
      const response = await ListingsAPI.get(`/public/stays/${stayIdStr}/hostel-room-prices`, {
        params,
      });
      return response.data;
    } catch (primaryErr) {
      if (primaryErr.response?.status === 404) {
        const response = await ListingsAPI.get(`/stays/${stayIdStr}/hostel-room-prices`, {
          params,
        });
        return response.data;
      }
      throw primaryErr;
    }
  } catch (error) {
    console.error("❌ Error fetching stay hostel room prices:", error.response?.data || error.message);
    throw error;
  }
};

export const getStayPropertyAvailability = async (stayId, checkInDate, checkOutDate) => {
  try {
    if (!stayId) {
      throw new Error("stayId is required");
    }
    if (!checkInDate) {
      throw new Error("checkInDate is required");
    }
    if (!checkOutDate) {
      throw new Error("checkOutDate is required");
    }

    const stayIdNum = Number(stayId);
    const stayIdStr = (!isNaN(stayIdNum) && stayIdNum > 0) ? String(stayIdNum) : String(stayId);

    const response = await ListingsAPI.get(`/stays/${stayIdStr}/property-availability`, {
      params: { checkInDate, checkOutDate },
    });
    return response.data;
  } catch (error) {
    console.error("❌ Error fetching stay property availability:", error.response?.data || error.message);
    throw error;
  }
};

// ✅ Get host profile data
export const getHost = async (hostId) => {
  try {
    if (!hostId) {
      throw new Error("hostId is required");
    }

    const hostIdNum = Number(hostId);
    const hostIdStr = (!isNaN(hostIdNum) && hostIdNum > 0) ? String(hostIdNum) : String(hostId);

    const response = await ListingsAPI.get(`/public/hosts/${hostIdStr}`);
    const payload = response.data;

    return payload; // Returns { host, businessInterests, statistics, listings, recentReviews }
  } catch (error) {
    console.error(`❌ Error fetching host ${hostId}:`, error.response?.data || error.message);
    throw error;
  }
};

// Get host-specific listings/content by lead user id
export const getHostContent = async (leadUserId, params = {}) => {
  try {
    if (!leadUserId) {
      throw new Error("leadUserId is required");
    }

    const leadUserIdNum = Number(leadUserId);
    const leadUserIdStr = (!isNaN(leadUserIdNum) && leadUserIdNum > 0) ? String(leadUserIdNum) : String(leadUserId);

    const response = await ListingsAPI.get(`/public/hosts/${leadUserIdStr}/content`, {
      params,
    });
    return response.data;
  } catch (error) {
    console.error(`❌ Error fetching host content for lead user ${leadUserId}:`, error.response?.data || error.message);
    throw error;
  }
};

// ✅ Get event reviews
export const getEventReviews = async (eventId) => {
  try {
    if (!eventId) {
      throw new Error("eventId is required");
    }
    const response = await ListingsAPI.get(`/reviews/event/${eventId}`);
    const payload = response.data;
    //console.log("✅ Event reviews fetched:", payload);
    return payload;
  } catch (error) {
    console.error(`❌ Error fetching reviews for event ${eventId}:`, error.response?.data || error.message);
    // Do not fallback to listing reviews for events. That can show unrelated reviews.
    // Return empty event reviews payload so UI shows "No reviews yet".
    return { ratingSummary: { totalReviews: 0, averageRating: 0 }, reviews: [] };
  }
};

// ✅ Get stay reviews
export const getStayReviews = async (stayId) => {
  try {
    if (!stayId) {
      throw new Error("stayId is required");
    }
    const response = await ListingsAPI.get(`/reviews/stay/${stayId}`);
    const payload = response.data;
    //console.log("✅ Stay reviews fetched:", payload);
    return payload;
  } catch (error) {
    console.error(`❌ Error fetching reviews for stay ${stayId}:`, error.response?.data || error.message);
    // Fallback to listing reviews if stay-specific endpoint fails
    return getListingReviews(stayId);
  }
};

// ✅ Cancel an order
const toPositiveStayCardNumber = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
};

const getStayCardReviewSummary = (payload) => {
  const summary =
    payload?.ratingSummary ||
    payload?.summary ||
    payload?.reviewSummary ||
    payload?.data?.ratingSummary ||
    payload?.data?.summary ||
    payload?.data?.reviewSummary ||
    {};

  const reviews = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.reviews)
      ? payload.reviews
      : Array.isArray(payload?.data?.reviews)
        ? payload.data.reviews
        : Array.isArray(payload?.data)
          ? payload.data
          : [];

  const averageRating = toPositiveStayCardNumber(
    summary.averageRating ?? summary.rating ?? payload?.averageRating ?? payload?.rating
  ) || 0;
  const rawTotalReviews =
    summary.totalReviews ??
    summary.reviewCount ??
    payload?.totalReviews ??
    payload?.reviewCount ??
    reviews.length;
  const totalReviews = Number.isFinite(Number(rawTotalReviews))
    ? Math.max(0, Number(rawTotalReviews))
    : reviews.length;

  return { averageRating, totalReviews };
};

const collectStayCardPrices = (payload) => {
  const prices = [];
  const addPrice = (value) => {
    const numeric = toPositiveStayCardNumber(value);
    if (numeric !== null) prices.push(numeric);
  };

  const addPriceObject = (value) => {
    if (value == null) return;
    if (typeof value !== "object") {
      addPrice(value);
      return;
    }

    addPrice(value.startingPrice);
    addPrice(value.individualPrice);
    addPrice(value.pricePerNight);
    addPrice(value.fullPropertyB2cPrice);
    addPrice(value.b2cPrice);
    addPrice(value.hikePrice);
    addPrice(value.basePrice);
    addPrice(value.amount);
    addPrice(value.price);

    if (value.mealPlanPricing && typeof value.mealPlanPricing === "object") {
      Object.values(value.mealPlanPricing).forEach(addPriceObject);
    }
  };

  addPriceObject(payload);
  addPriceObject(payload?.data);

  [
    payload?.price,
    payload?.prices,
    payload?.data?.price,
    payload?.data?.prices,
    payload?.rooms,
    payload?.roomTypes,
    payload?.bedConfigs,
    payload?.data?.rooms,
    payload?.data?.roomTypes,
    payload?.data?.bedConfigs,
  ].forEach((collection) => {
    if (Array.isArray(collection)) collection.forEach(addPriceObject);
    else addPriceObject(collection);
  });

  return prices;
};

/**
 * Loads the rating summary and starting nightly rate used by Stay cards.
 * Values come only from public backend endpoints; no display fallback is invented.
 */
export const getStayCardMetadata = async (stay = {}) => {
  const stayId = stay?.stayId ?? stay?.stay_id ?? stay?.id ?? stay?._id;
  if (stayId == null || stayId === "") return {};

  const existingRating = [
    stay?.averageRating,
    stay?.ratingSummary?.averageRating,
    stay?.reviewSummary?.averageRating,
    stay?.summary?.averageRating,
    stay?.rating,
  ]
    .map(toPositiveStayCardNumber)
    .find((value) => value !== null) || null;
  const existingReviewCount = Number(
    stay?.totalReviews ?? stay?.ratingSummary?.totalReviews ?? stay?.reviewCount ?? 0
  );
  const existingPrices = collectStayCardPrices(stay);
  const existingStartingPrice = existingPrices.length > 0 ? Math.min(...existingPrices) : null;

  const reviewRequest = existingRating !== null && existingReviewCount > 0
    ? Promise.resolve({ averageRating: existingRating, totalReviews: existingReviewCount })
    : getStayReviews(stayId).then(getStayCardReviewSummary);

  const priceRequest = existingStartingPrice !== null
    ? Promise.resolve(existingStartingPrice)
    : (async () => {
        const stayType = String(
          stay?.bookingScope || stay?.inventoryScope || stay?.propertyType || stay?.stayType || ""
        ).toLowerCase();
        const isHostel = stayType.includes("hostel") || Boolean(stay?.isHostel);

        try {
          const pricePayload = isHostel
            ? await getStayHostelRoomPrices(stayId)
            : await getStayHotelRoomPrices(stayId);
          const prices = collectStayCardPrices(pricePayload);
          if (prices.length > 0) return Math.min(...prices);
        } catch (error) {
          // Property-based stays can legitimately omit the room-price endpoint.
        }

        try {
          const detailPayload = await getStayDetails(stayId);
          const detailPrices = collectStayCardPrices(detailPayload);
          return detailPrices.length > 0 ? Math.min(...detailPrices) : null;
        } catch (error) {
          return null;
        }
      })();

  const [reviewResult, priceResult] = await Promise.allSettled([reviewRequest, priceRequest]);
  const reviewMetadata = reviewResult.status === "fulfilled"
    ? reviewResult.value
    : { averageRating: existingRating || 0, totalReviews: Math.max(0, existingReviewCount || 0) };
  const startingPrice = priceResult.status === "fulfilled"
    ? priceResult.value
    : existingStartingPrice;

  const resolvedAverageRating =
    toPositiveStayCardNumber(reviewMetadata.averageRating) || existingRating || 0;
  const resolvedTotalReviews = reviewMetadata.totalReviews > 0
    ? reviewMetadata.totalReviews
    : Math.max(0, existingReviewCount || 0);

  return {
    averageRating: resolvedAverageRating,
    totalReviews: resolvedTotalReviews,
    ...(startingPrice !== null && startingPrice > 0
      ? { startingPrice, individualPrice: startingPrice }
      : {}),
  };
};

export const cancelOrder = async (orderId, cancelData) => {
  try {
    // Validate parameters
    if (!orderId) {
      throw new Error("orderId is required");
    }
    if (!cancelData || !cancelData.reason) {
      throw new Error("reason is required in cancelData");
    }

    // Ensure orderId is a string (URL parameter)
    const orderIdNum = Number(orderId);
    const orderIdStr = (!isNaN(orderIdNum) && orderIdNum > 0) ? String(orderIdNum) : String(orderId);

    const response = await ListingsAPI.post(`/orders/${orderIdStr}/cancel`, {
      reason: cancelData.reason,
      adminOverride: cancelData.adminOverride || false,
    });

    //console.log("✅ Order cancelled successfully:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ Error cancelling order:", error.response?.data || error.message);
    throw error;
  }
};

// ✅ Cancel an EVENT order
export const cancelEventOrder = async (orderId, cancelData) => {
  try {
    if (!orderId) {
      throw new Error("orderId is required");
    }
    if (!cancelData || !cancelData.reason) {
      throw new Error("reason is required in cancelData");
    }

    const orderIdNum = Number(orderId);
    const orderIdStr = (!isNaN(orderIdNum) && orderIdNum > 0) ? String(orderIdNum) : String(orderId);

    const body = {
      reason: cancelData.reason,
      adminOverride: cancelData.adminOverride || false,
    };

    const response = await ListingsAPI.post(`/orders/${orderIdStr}/cancel`, body);
    //console.log("✅ Event order cancelled successfully:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ Error cancelling event order:", error.response?.data || error.message);
    throw error;
  }
};

export const getFoodMenus = async (limit = 20, offset = 0, sortBy = "newest") => {
  try {
    const response = await ListingsAPI.get("/public/food-menus", {
      params: { limit, offset, sortBy },
    });
    const payload = response.data;
    //console.log(`✅ Food menus fetched (raw):`, payload);

    // Extract section metadata from backend if present
    const section = payload?.section || null;

    let listings = [];
    let totalCount = null;
    let hasMore = null;

    if (Array.isArray(payload)) {
      listings = payload;
    } else if (payload && typeof payload === "object") {
      listings = payload.foodMenus || payload.food_menus || payload.listings || payload.data || [];
      if (!Array.isArray(listings) && payload.data && typeof payload.data === "object") {
        listings = payload.data.foodMenus || payload.data.food_menus || payload.data.listings || payload.data || [];
      }
      if (!Array.isArray(listings) && Array.isArray(payload.items)) {
        listings = payload.items;
      }

      if (payload.totalCount !== undefined) totalCount = payload.totalCount;
      else if (payload.total !== undefined) totalCount = payload.total;
      else if (payload.count !== undefined) totalCount = payload.count;
      else if (payload.pagination?.totalItems !== undefined) totalCount = payload.pagination.totalItems;

      if (payload.hasMore !== undefined) hasMore = payload.hasMore;
      else if (payload.has_more !== undefined) hasMore = payload.has_more;
      else if (payload.pagination?.hasNextPage !== undefined) hasMore = payload.pagination.hasNextPage;
    }

    const finalListings = Array.isArray(listings) ? listings : [];
    //console.log(`✅ Food menus normalized:`, finalListings);
    return { section, listings: finalListings, totalCount, hasMore };
  } catch (error) {
    console.error(`❌ Error fetching food menus:`, error.response?.data || error.message);
    throw error;
  }
};

export const filterFoodMenus = async (filters = {}) => {
  try {
    const response = await ListingsAPI.get("/public/food-menus/filter", {
      params: filters,
    });
    const payload = response.data;
    return normalizePublicFilterPayload(payload, ["foodMenus", "food_menus"]);
  } catch (error) {
    console.error(`❌ Error filtering food menus:`, error.response?.data || error.message);
    throw error;
  }
};

export const getPlaces = async (limit = 20, offset = 0, sortBy = "newest") => {
  try {
    const response = await ListingsAPI.get("/public/places", {
      params: { limit, offset, sortBy },
    });
    const payload = response.data;
    // console.log(`✅ Places nearby fetched (raw):`, payload);

    // Extract section metadata from backend if present
    const section = payload?.section || null;

    let listings = [];
    let totalCount = null;
    let hasMore = null;

    if (Array.isArray(payload)) {
      listings = payload;
    } else if (payload && typeof payload === "object") {
      listings = payload.places || payload.listings || payload.data || [];
      if (!Array.isArray(listings) && payload.data && typeof payload.data === "object") {
        listings = payload.data.places || payload.data.listings || payload.data || [];
      }
      if (!Array.isArray(listings) && Array.isArray(payload.items)) {
        listings = payload.items;
      }

      if (payload.totalCount !== undefined) totalCount = payload.totalCount;
      else if (payload.total !== undefined) totalCount = payload.total;
      else if (payload.count !== undefined) totalCount = payload.count;
      else if (payload.pagination?.totalItems !== undefined) totalCount = payload.pagination.totalItems;

      if (payload.hasMore !== undefined) hasMore = payload.hasMore;
      else if (payload.has_more !== undefined) hasMore = payload.has_more;
      else if (payload.pagination?.hasNextPage !== undefined) hasMore = payload.pagination.hasNextPage;
    }

    const finalListings = Array.isArray(listings) ? listings : [];
    //console.log(`✅ Places nearby normalized:`, finalListings);
    return { section, listings: finalListings, totalCount, hasMore };
  } catch (error) {
    console.error(`❌ Error fetching places:`, error.response?.data || error.message);
    throw error;
  }
};

export const filterPlaces = async (filters = {}) => {
  try {
    const response = await ListingsAPI.get("/public/places/filter", {
      params: filters,
    });
    const payload = response.data;
    return normalizePublicFilterPayload(payload, ["places"]);
  } catch (error) {
    console.error(`❌ Error filtering places:`, error.response?.data || error.message);
    throw error;
  }
};

// Search nearby listings by geocoded place
// API: GET /api/public/search/nearby
// Query: businessInterest, locationName, date (EVENTS only), limit, offset
export const searchNearbyListings = async ({
  businessInterest,
  locationName,
  date,
  limit = 20,
  offset = 0,
} = {}) => {
  try {
    if (!businessInterest) {
      throw new Error("businessInterest is required");
    }
    if (!locationName || !String(locationName).trim()) {
      throw new Error("locationName is required");
    }

    const params = {
      businessInterest: String(businessInterest).toUpperCase(),
      locationName: String(locationName).trim(),
      limit,
      offset,
    };

    // date is used only for EVENTS in this API
    if (params.businessInterest === "EVENTS" && date) {
      params.date = date;
    }

    const response = await ListingsAPI.get("/public/search/nearby", { params });
    const payload = response.data;
    //console.log("✅ Nearby search fetched (raw):", payload);

    let listings = [];
    let totalCount = null;
    let hasMore = null;

    if (Array.isArray(payload)) {
      listings = payload;
    } else if (payload && typeof payload === "object") {
      if (Array.isArray(payload.data)) listings = payload.data;
      else if (Array.isArray(payload.items)) listings = payload.items;
      else if (Array.isArray(payload.listings)) listings = payload.listings;
      else if (Array.isArray(payload.results)) listings = payload.results;

      if (payload.totalCount !== undefined) totalCount = payload.totalCount;
      else if (payload.total_count !== undefined) totalCount = payload.total_count;
      else if (payload.total !== undefined) totalCount = payload.total;
      else if (payload.count !== undefined) totalCount = payload.count;
      else if (payload.pagination?.totalItems !== undefined) totalCount = payload.pagination.totalItems;
      else if (payload.pagination?.totalCount !== undefined) totalCount = payload.pagination.totalCount;
      else if (payload.pagination?.total_count !== undefined) totalCount = payload.pagination.total_count;
      else if (payload.pagination?.total !== undefined) totalCount = payload.pagination.total;
      else if (payload.pagination?.count !== undefined) totalCount = payload.pagination.count;
      else if (payload.meta?.totalCount !== undefined) totalCount = payload.meta.totalCount;
      else if (payload.meta?.total_count !== undefined) totalCount = payload.meta.total_count;
      else if (payload.meta?.total !== undefined) totalCount = payload.meta.total;
      else if (payload.data?.totalCount !== undefined) totalCount = payload.data.totalCount;

      if (payload.hasMore !== undefined) hasMore = payload.hasMore;
      else if (payload.has_more !== undefined) hasMore = payload.has_more;
      else if (payload.pagination?.hasMore !== undefined) hasMore = payload.pagination.hasMore;
      else if (payload.pagination?.has_more !== undefined) hasMore = payload.pagination.has_more;
      else if (payload.pagination?.hasNextPage !== undefined) hasMore = payload.pagination.hasNextPage;
      else if (payload.meta?.hasMore !== undefined) hasMore = payload.meta.hasMore;
      else if (payload.meta?.has_more !== undefined) hasMore = payload.meta.has_more;
      else if (payload.data?.hasMore !== undefined) hasMore = payload.data.hasMore;
    }

    return {
      listings: Array.isArray(listings) ? listings : [],
      totalCount,
      hasMore,
      raw: payload,
    };
  } catch (error) {
    console.error("❌ Error searching nearby listings:", error.response?.data || error.message);
    throw error;
  }
};

export const getFoodDetails = async (foodMenuId) => {
  try {
    if (!foodMenuId) {
      throw new Error("foodMenuId is required");
    }

    const response = await ListingsAPI.get(`/public/food-menus/${foodMenuId}`);
    const payload = response.data;
    //console.log("✅ Food menu details fetched (raw):", payload);

    if (payload && typeof payload === "object") {
      if (payload.foodMenu) return payload.foodMenu;
      if (payload.data && typeof payload.data === "object") return payload.data;
    }

    return payload;
  } catch (error) {
    console.error("❌ Error fetching food menu details:", error.response?.data || error.message);
    throw error;
  }
};

export const getPlaceDetails = async (placeId) => {
  try {
    if (!placeId) {
      throw new Error("placeId is required");
    }

    const response = await ListingsAPI.get(`/public/places/${placeId}`);
    const payload = response.data;
    //console.log("✅ Place details fetched (raw):", payload);

    if (payload && typeof payload === "object") {
      if (payload.place) return payload.place;
      if (payload.data && typeof payload.data === "object") return payload.data;
    }

    return payload;
  } catch (error) {
    console.error("❌ Error fetching place details:", error.response?.data || error.message);
    throw error;
  }
};
// ✅ Get lead details (host details) from leads API
export const getLeadDetails = async (leadId) => {
  try {
    const token = localStorage.getItem("jwtToken");
    if (!token) return null;

    if (!leadId) {
      throw new Error("leadId is required");
    }

    // Ensure leadId is a number or string
    const leadIdNum = Number(leadId);
    const leadIdStr = (!isNaN(leadIdNum) && leadIdNum > 0) ? String(leadIdNum) : String(leadId);

    // Call /api/leads/{id} which should be proxied correctly
    const response = await ListingsAPI.get(`/leads/${leadIdStr}`);
    const payload = response.data;
    //console.log("✅ Lead details fetched (raw):", payload);

    return payload;
  } catch (error) {
    if (error.response?.status !== 401) {
      console.error(`❌ Error fetching lead ${leadId}:`, error.response?.data || error.message);
    }
    throw error;
  }
};

export const sendOrderMessage = async (orderId, messageText) => {
  try {
    const response = await ListingsAPI.post(`/orders/${orderId}/messages`, { messageText });
    return response.data;
  } catch (error) {
    console.error("❌ Error sending order message:", error);
    throw error;
  }
};

export const getOrderMessages = async (orderId) => {
  try {
    const response = await ListingsAPI.get(`/orders/${orderId}/messages`);
    return response.data;
  } catch (error) {
    console.error("Error fetching order messages:", error.response?.data || error.message);
    throw error;
  }
};

export const getCancellationReasons = async () => {
  try {
    const response = await ListingsAPI.get("/listing-admin-config/cancellation-reasons");
    const data = response.data;
    if (data && Array.isArray(data.reasons)) return data.reasons;
    if (data && Array.isArray(data.data)) return data.data;
    if (Array.isArray(data)) return data;
    return [];
  } catch (error) {
    console.error("❌ Error fetching cancellation reasons:", error);
    return [];
  }
};

export const getBlogs = async () => {
  try {
    const response = await ListingsAPI.get('/blogs');
    const data = response.data;
    if (data && Array.isArray(data.items)) return data.items;
    if (Array.isArray(data)) return data;
    return [];
  } catch (error) {
    console.error('? Error fetching blogs:', error);
    return [];
  }
};

export const getBlogBySlug = async (slug) => {
  try {
    const response = await ListingsAPI.get(`/blogs/${slug}`);
    return response.data;
  } catch (error) {
    console.error(`❌ Error fetching blog ${slug}:`, error);
    throw error;
  }
};

/**
 * Public Direct Booking API - Fetch lead details, listingId, and UPI ID by token
 * GET /api/public/direct-bookings/:token
 */
export const getPublicDirectBooking = async (token) => {
  if (!token) throw new Error("Direct booking token is required");
  const baseUrl = getApiBaseURL();
  const endpoint = baseUrl.endsWith("/api")
    ? `${baseUrl}/public/direct-bookings/${token}`
    : `${baseUrl}/api/public/direct-bookings/${token}`;

  try {
    const response = await axios.get(endpoint);
    return response.data?.data || response.data;
  } catch (error) {
    // If testing with a dummy/test token or during development when token is not yet on server
    const isDummy =
      token.startsWith("dummy") ||
      token.startsWith("test") ||
      token.startsWith("demo") ||
      token.includes("-") ||
      error?.response?.status === 404;

    if (isDummy) {
      console.warn(`[getPublicDirectBooking] Using mock direct booking data for token: "${token}"`);
      const numberMatch = token.match(/(\d+)$/);
      const mockListingId = numberMatch ? Number(numberMatch[1]) : 55;
      return {
        token,
        listingId: mockListingId,
        title: "Nature Walk",
        description: "Guided nature walk",
        location: "Bengaluru",
        coverPhotoUrl: null,
        leadName: "Suraj Kumar",
        leadPhoneNumber: "9876543210",
        upiId: "suraj@upi",
        qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent("upi://pay?pa=suraj@upi&pn=Suraj%20Kumar")}`,
      };
    }
    throw error;
  }
};

/**
 * Public Direct Booking Offline Reservation Slots API - Fetch offline reservation slots for a direct booking token
 * GET /api/public/direct-bookings/:token/offline-reservation-slots
 * 
 * Response shape:
 * {
 *   "listingId": 123,
 *   "basePricePerGuest": 500,
 *   "availableSlots": 20,
 *   "priorityFee": 0,
 *   "timeSlots": [
 *     { "id": "slot-1", "startTime": "09:00", "endTime": "11:00" }
 *   ]
 * }
 */
export const getPublicDirectBookingOfflineReservationSlots = async (token) => {
  if (!token) throw new Error("Direct booking token is required");
  const baseUrl = getApiBaseURL();
  const endpoint = baseUrl.endsWith("/api")
    ? `${baseUrl}/public/direct-bookings/${token}/offline-reservation-slots`
    : `${baseUrl}/api/public/direct-bookings/${token}/offline-reservation-slots`;

  try {
    const response = await axios.get(endpoint);
    return response.data?.data || response.data;
  } catch (error) {
    const isDummy =
      token.startsWith("dummy") ||
      token.startsWith("test") ||
      token.startsWith("demo") ||
      token.includes("-") ||
      error?.response?.status === 404;

    if (isDummy) {
      console.warn(`[getPublicDirectBookingOfflineReservationSlots] Using mock direct booking slot data for token: "${token}"`);
      return {
        listingId: 123,
        basePricePerGuest: 500,
        availableSlots: 20,
        priorityFee: 0,
        timeSlots: [
          { id: "slot-1", startTime: "09:00", endTime: "11:00" }
        ],
      };
    }
    throw error;
  }
};

export const getPublicDirectBookingOfflineSlots = getPublicDirectBookingOfflineReservationSlots;

/**
 * Public Direct Booking Slots API - Fetch available slots for a direct booking token and date
 * GET /api/public/direct-bookings/:token/offline-reservation-slots
 */
export const getPublicDirectBookingSlots = async (token, bookingDate) => {
  return getPublicDirectBookingOfflineReservationSlots(token);
};

/**
 * Public Direct Booking Preview Price API - Calculate/preview price for direct booking
 * POST /api/public/direct-bookings/:token/preview-price
 * Content-Type: application/json
 * 
 * Payload:
 * {
 *   "bookingSlotId": 123,
 *   "bookingDate": "2026-09-20",
 *   "guestCount": 2,
 *   "includePriority": true
 * }
 */
export const parseNumericSlotId = (val) => {
  if (val == null || val === "") return null;
  return val;
};

export const previewPublicDirectBookingPrice = async (token, {
  bookingSlotId,
  bookingDate,
  guestCount = 1,
  includePriority = true,
  isPrivateBooking,
  privateBooking,
} = {}) => {
  if (!token) throw new Error("Direct booking token is required");
  const baseUrl = getApiBaseURL();
  const endpoint = baseUrl.endsWith("/api")
    ? `${baseUrl}/public/direct-bookings/${token}/preview-price`
    : `${baseUrl}/api/public/direct-bookings/${token}/preview-price`;

  const cleanDate = (() => {
    if (!bookingDate) return undefined;
    if (typeof bookingDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) return bookingDate;
    try {
      const dt = new Date(bookingDate);
      if (!isNaN(dt.getTime())) {
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      }
    } catch {}
    return String(bookingDate);
  })();

  const cleanSlotId = (() => {
    if (bookingSlotId == null || bookingSlotId === "" || Number.isNaN(bookingSlotId)) return undefined;
    if (typeof bookingSlotId === "string") return bookingSlotId.trim();
    if (typeof bookingSlotId === "number" && Number.isFinite(bookingSlotId)) {
      return String(bookingSlotId).length > 6 ? `slot-${bookingSlotId}` : bookingSlotId;
    }
    return String(bookingSlotId);
  })();

  const payload = {
    ...(cleanSlotId != null ? { bookingSlotId: cleanSlotId } : {}),
    ...(cleanDate ? { bookingDate: cleanDate } : {}),
    guestCount: Math.max(1, Number(guestCount) || 1),
    includePriority: Boolean(includePriority),
    ...(isPrivateBooking !== undefined || privateBooking !== undefined ? { isPrivateBooking: Boolean(isPrivateBooking || privateBooking), privateBooking: Boolean(isPrivateBooking || privateBooking) } : {}),
  };

  try {
    const response = await axios.post(endpoint, payload, {
      headers: { "Content-Type": "application/json" },
    });
    return response.data;
  } catch (error) {
    // Fallback attempt to offline-reservation-price if preview-price 404s
    if (error?.response?.status === 404) {
      try {
        const altEndpoint = baseUrl.endsWith("/api")
          ? `${baseUrl}/public/direct-bookings/${token}/offline-reservation-price`
          : `${baseUrl}/api/public/direct-bookings/${token}/offline-reservation-price`;
        const altResponse = await axios.post(altEndpoint, payload, {
          headers: { "Content-Type": "application/json" },
        });
        return altResponse.data;
      } catch (altErr) {
        // continue to mock/error handling
      }
    }

    const isDummy =
      token.startsWith("dummy") ||
      token.startsWith("test") ||
      token.startsWith("demo") ||
      token.includes("-") ||
      error?.response?.status === 404;

    if (isDummy) {
      console.warn(`[previewPublicDirectBookingPrice] Using mock direct booking price data for token: "${token}"`);
      return {
        totalAmount: includePriority ? 1298 : 1100,
        finalPayableAmount: includePriority ? 1298 : 1100,
        pricing: {
          totalPrice: includePriority ? 1298 : 1100,
          priorityFee: includePriority ? 198 : 0,
        }
      };
    }
    throw error;
  }
};

export const calculatePublicDirectBookingOfflinePrice = previewPublicDirectBookingPrice;

/**
 * Submit Direct Booking Payment Confirmation
 * POST /api/public/direct-bookings/:token/submit
 * Content-Type: multipart/form-data
 *
 * Payload:
 * - customerName (string)
 * - customerPhone (string)
 * - bookingDate (string YYYY-MM-DD)
 * - bookingSlotId (number)
 * - guestCount (number)
 * - utrNumber (string)
 * - paymentScreenshot (binary file)
 */
export const submitPublicDirectBooking = async (token, payload) => {
  if (!token) throw new Error("Direct booking token is required");
  const baseUrl = getApiBaseURL();
  const endpoint = baseUrl.endsWith("/api")
    ? `${baseUrl}/public/direct-bookings/${token}/submit`
    : `${baseUrl}/api/public/direct-bookings/${token}/submit`;

  let formData;
  if (payload instanceof FormData) {
    formData = payload;
  } else {
    formData = new FormData();
    Object.keys(payload || {}).forEach((key) => {
      const val = payload[key];
      if (val !== undefined && val !== null) {
        formData.append(key, val);
      }
    });
  }

  try {
    const response = await axios.post(endpoint, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data?.data || response.data;
  } catch (error) {
    // If testing with a dummy/test token or during development when token endpoint returns 404
    const isDummy =
      token.startsWith("dummy") ||
      token.startsWith("test") ||
      token.startsWith("demo") ||
      token.includes("-") ||
      error?.response?.status === 404;

    if (isDummy) {
      console.warn(`[submitPublicDirectBooking] Mock success for token "${token}"`);
      return {
        success: true,
        message: "Booking submitted successfully",
      };
    }
    throw error;
  }
};

/**
 * GET /api/public/events/:id/ticket-prices
 * Fetches dynamic ticket price(s) for an event.
 * Response: { "price": [450, 750, 1200] } or { "price": 450 }
 */
export const getEventTicketPrice = async (eventId, ticketTypeId) => {
  if (!eventId) throw new Error("Event ID is required");

  const params = ticketTypeId != null ? { ticketTypeId } : {};
  let response;
  try {
    response = await ListingsAPI.get(`/public/events/${eventId}/ticket-prices`, {
      params,
    });
  } catch (err) {
    const baseUrl = getApiBaseURL();
    const endpoint = baseUrl.endsWith("/api")
      ? `${baseUrl}/public/events/${eventId}/ticket-prices`
      : `${baseUrl}/api/public/events/${eventId}/ticket-prices`;
    response = await axios.get(endpoint, {
      params,
    });
  }

  const rawData = response?.data;
  const data = rawData?.data !== undefined ? rawData.data : rawData;
  return data;
};

export const getEventTicketPrices = getEventTicketPrice;

/**
 * GET /api/public/reel-media/:reelId
 * Fetches media information (videoUrl, etc.) for an Instagram reel.
 * Public endpoint (no admin token required).
 */
export const getPublicReelMedia = async (reelId) => {
  if (!reelId) throw new Error("Reel ID is required");

  let response;
  try {
    response = await ListingsAPI.get(`/public/reel-media/${encodeURIComponent(reelId)}`);
  } catch (err) {
    const baseUrl = getApiBaseURL();
    const endpoint = baseUrl.endsWith("/api")
      ? `${baseUrl}/public/reel-media/${encodeURIComponent(reelId)}`
      : `${baseUrl}/api/public/reel-media/${encodeURIComponent(reelId)}`;
    response = await axios.get(endpoint);
  }

  const rawData = response?.data;
  return rawData?.data !== undefined ? rawData.data : rawData;
};

