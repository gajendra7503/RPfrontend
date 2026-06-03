import axios from "axios";

const axiosInstance = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL,

  headers: {
    "Content-Type":
      "application/json",
  },
});


// REQUEST INTERCEPTOR
axiosInstance.interceptors.request.use(
  (config) => {

    const token =
      localStorage.getItem(
        "accessToken"
      );

    // attach token
    if (token) {
      config.headers.Authorization =
        `Bearer ${token}`;
    }

    return config;
  },

  (error) => {
    return Promise.reject(error);
  }
);


// RESPONSE INTERCEPTOR
axiosInstance.interceptors.response.use(

  (response) => response,

  async (error) => {

    const originalRequest =
      error.config;

    // token expired
    if (
      error.response?.status === 401 &&
      !originalRequest._retry
    ) {

      originalRequest._retry = true;

      try {

        const refreshToken =
          localStorage.getItem(
            "refreshToken"
          );

        // refresh access token
        const response =
          await axios.post(
            `${import.meta.env.VITE_API_BASE_URL}/auth/refresh-token`,
            {
              refreshToken,
            }
          );

        const newAccessToken =
          response.data.data.accessToken;

        // save new token
        localStorage.setItem(
          "accessToken",
          newAccessToken
        );

        // update request header
        originalRequest.headers.Authorization =
          `Bearer ${newAccessToken}`;

        // retry original request
        return axiosInstance(
          originalRequest
        );

      } catch (refreshError) {

        // logout user
        localStorage.removeItem(
          "accessToken"
        );

        localStorage.removeItem(
          "refreshToken"
        );

        // redirect login
        window.location.href = "/";

        return Promise.reject(
          refreshError
        );
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;