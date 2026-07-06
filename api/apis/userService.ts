import { isAxiosError } from "axios";
import { User } from "../../types/User";
import api from "../../utils/api";

// get user profile
export const getUserProfile = async (): Promise<User> => {
  try {
    const response = await api.get<{ data: User }>("/user/profile");
    return response.data.data;
  } catch (error) {
    console.error(
      "Error fetching user profile:",
      isAxiosError(error) ? error.response?.data : error,
    );
    // Re-throw the original error to preserve .response property for proper handling
    throw error;
  }
};

// user profile update
export const updateUserProfile = async (
  payload: Partial<User>,
): Promise<User> => {
  try {
    const response = await api.patch<{ data: User }>(
      "/user/update-profile",
      payload,
    );
    return response.data.data;
  } catch (error) {
    console.error(
      "Error updating profile:",
      isAxiosError(error) ? error.response?.data : error,
    );

    throw error;
  }
};
