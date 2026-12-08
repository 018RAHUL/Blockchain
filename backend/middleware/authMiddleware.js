// TEMPORARY authentication middleware.
// Later this will be replaced with MetaMask signature authentication + JWT.

const authMiddleware = (req, res, next) => {
    const walletAddress = req.headers["wallet-address"];

    if (!walletAddress) {
        return res.status(401).json({
            message: "Wallet address required"
        });
    }

    req.walletAddress = walletAddress.toLowerCase();

    next();
};

module.exports = authMiddleware;
