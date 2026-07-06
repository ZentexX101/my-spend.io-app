//one time error message function
export const handleError = (error: any) => {
  let message = "Something went wrong";
  if (error.response?.data?.message) {
    message = error.response.data.message;
  } else if (error.message) {
    message = error.message;
  } else if (error.response?.data?.error) {
    message = error.response.data.error;
  }
  return { success: false, message };
};
