const MAX_ADMIN_COUNT = 2;

function canCreateAdmin(currentAdminCount) {
    if (!Number.isInteger(currentAdminCount) || currentAdminCount < 0) {
        return false;
    }

    return currentAdminCount < MAX_ADMIN_COUNT;
}

module.exports = {
    MAX_ADMIN_COUNT,
    canCreateAdmin
};
