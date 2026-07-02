//one time error message function
export const handleError = (error: any) => {
  let message = "Something went wrong";
  if (error.response?.data?.message) {
    message = error.response.data.message;
  } else if (error.message) {
    message = error.message;
  }
  return { success: false, message };
};
