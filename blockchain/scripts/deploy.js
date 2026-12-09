require("dotenv").config();
const hre = require("hardhat");

async function main() {
    const [deployer] = await hre.ethers.getSigners();
    const arbiterAddress =
        process.env.INITIAL_ARBITER_ADDRESS || deployer.address;

    const BusinessEscrow = await hre.ethers.getContractFactory("BusinessEscrow");
    const escrow = await BusinessEscrow.deploy(arbiterAddress);

    await escrow.waitForDeployment();

    console.log("BusinessEscrow deployed");
    console.log("Admin:", deployer.address);
    console.log("Initial arbiter:", arbiterAddress);
    console.log("Contract address:", await escrow.getAddress());
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
