export const checkPhoneNumber = (phone) => {
    const regex = /^0[0-9]{9}$/;

    //check if phone number have letter
    if(/[^0-9]/.test(phone)) return false

    // Check if phone number is valid
    const phoneLength = phone.length;
    if(phoneLength !== 10) return false

    return regex.test(phone) ? true : false;
}