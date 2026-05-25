import hardhatEthers from "@nomicfoundation/hardhat-ethers";
import hardhatVerify from "@nomicfoundation/hardhat-verify";
import { configVariable, defineConfig } from "hardhat/config";
import "dotenv/config";

export default defineConfig({
  plugins: [hardhatEthers, hardhatVerify],
  solidity: {
    profiles: {
      default: {
        version: "0.8.26",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200
          },
          viaIR: true
        }
      },
      production: {
        version: "0.8.26",
        settings: {
          optimizer: {
            enabled: true,
            runs: 800
          },
          viaIR: true
        }
      }
    }
  },
  networks: {
    hardhatMainnet: {
      type: "edr-simulated",
      chainType: "l1"
    },
    xlayer: {
      type: "http",
      chainType: "l1",
      url: configVariable("XLAYER_RPC_URL"),
      accounts: [configVariable("PRIVATE_KEY")]
    },
    xlayerTestnet: {
      type: "http",
      chainType: "l1",
      url: configVariable("XLAYER_TESTNET_RPC_URL"),
      accounts: [configVariable("PRIVATE_KEY")]
    }
  }
});
