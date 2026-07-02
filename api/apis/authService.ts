import api from "@/app/utils/api";
import { handleError } from "@/app/utils/utils";

//Register user
export const register = async (userData) => {
  try {
    const response = await api.post("/auth/register", JSON.stringify(userData));
    return { success: true, data: response.data, status: response.status };
  } catch (error) {
    return { success: false, message: handleError(error).message };
  }
};

//pending multiple code
