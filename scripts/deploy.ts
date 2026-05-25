import { writeFile } from "node:fs/promises";
import { network } from "hardhat";
import { AbiCoder, Contract, concat, getAddress, keccak256, toBeHex, zeroPadValue } from "ethers";
import "dotenv/config";

const XLAYER_CHAIN_ID = 196n;
const XLAYER_TESTNET_CHAIN_ID = 1952n;
const DEFAULT_XLAYER_POOL_MANAGER = "0x360e68faccca8ca495c1b759fd9eee466db9fb32";
const BEFORE_SWAP_FLAG = 1n << 7n;
const AFTER_SWAP_FLAG = 1n << 6n;
const HOOK_FLAGS = BEFORE_SWAP_FLAG | AFTER_SWAP_FLAG;
const HOOK_FLAG_MASK = (1n << 14n) - 1n;
const DYNAMIC_FEE_FLAG = 0x800000;
const SQRT_PRICE_1_1 = 2n ** 96n;
const POOL_MANAGER_ABI = [
  "function initialize((address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks) key,uint160 sqrtPriceX96) external returns (int24 tick)"
];

type DeploymentRecord = {
  chainId: string;
  deployer: string;
  poolManager: string;
  create2Deployer: string;
  hook: string;
  hookSalt: string;
  tokens: {
    teamA: string;
    teamB: string;
  };
  pool: {
    poolId: string;
    currency0: string;
    currency1: string;
    fee: number;
    tickSpacing: number;
  };
  transactions: Record<string, string | null>;
};

async function main() {
  const connection = await network.create();
  const { ethers } = connection;
  const [deployer] = await ethers.getSigners();
  const chain = await ethers.provider.getNetwork();
  const deployerAddress = await deployer.getAddress();

  const hookOwner = getAddress(process.env.HOOK_OWNER || deployerAddress);
  const poolManagerDeployment = await resolvePoolManager(chain.chainId, deployerAddress, ethers);
  const poolManagerAddress = poolManagerDeployment.address;

  console.log(`Network chainId: ${chain.chainId}`);
  console.log(`Deployer: ${deployerAddress}`);
  console.log(`PoolManager: ${poolManagerAddress}`);

  const create2 = await ethers.deployContract("Create2Deployer");
  await create2.waitForDeployment();
  const create2Address = await create2.getAddress();
  const create2DeployTx = create2.deploymentTransaction();
  console.log(`Create2Deployer: ${create2Address}`);

  const hookFactory = await ethers.getContractFactory("FanMomentumHook");
  const constructorArgs = AbiCoder.defaultAbiCoder().encode(
    ["address", "address"],
    [poolManagerAddress, hookOwner]
  );
  const hookInitCode = concat([hookFactory.bytecode, constructorArgs]);
  const { salt, hookAddress } = findSalt(create2Address, hookInitCode);
  console.log(`Mined hook salt: ${salt}`);
  console.log(`Expected hook address: ${hookAddress}`);

  const hookDeployTx = await create2.deploy(salt, hookInitCode);
  const hookReceipt = await hookDeployTx.wait();
  const hook = await ethers.getContractAt("FanMomentumHook", hookAddress);
  console.log(`FanMomentumHook deployed: ${await hook.getAddress()}`);

  const tokenFactory = await ethers.getContractFactory("MockFanToken");
  const teamA = await tokenFactory.deploy("Brazil Fan Pulse", "BRA", deployerAddress);
  await teamA.waitForDeployment();
  const teamAAddress = await teamA.getAddress();

  const teamB = await tokenFactory.deploy("Argentina Fan Pulse", "ARG", deployerAddress);
  await teamB.waitForDeployment();
  const teamBAddress = await teamB.getAddress();
  console.log(`BRA token: ${teamAAddress}`);
  console.log(`ARG token: ${teamBAddress}`);

  const [currency0, currency1] = sortCurrencies(teamAAddress, teamBAddress);
  const poolKey = {
    currency0,
    currency1,
    fee: DYNAMIC_FEE_FLAG,
    tickSpacing: 60,
    hooks: hookAddress
  };
  const poolId = keccak256(
    AbiCoder.defaultAbiCoder().encode(
      ["tuple(address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks)"],
      [poolKey]
    )
  );

  const poolManager = new Contract(poolManagerAddress, POOL_MANAGER_ABI, deployer);
  const initTx = await poolManager.initialize(poolKey, SQRT_PRICE_1_1);
  const initReceipt = await initTx.wait();
  console.log(`Initialized dynamic-fee v4 pool: ${poolId}`);

  const record: DeploymentRecord = {
    chainId: chain.chainId.toString(),
    deployer: deployerAddress,
    poolManager: poolManagerAddress,
    create2Deployer: create2Address,
    hook: hookAddress,
    hookSalt: salt,
    tokens: {
      teamA: teamAAddress,
      teamB: teamBAddress
    },
    pool: {
      poolId,
      currency0,
      currency1,
      fee: DYNAMIC_FEE_FLAG,
      tickSpacing: 60
    },
    transactions: {
      poolManager: poolManagerDeployment.transactionHash,
      create2Deployer: create2DeployTx?.hash ?? null,
      hook: hookReceipt?.hash ?? null,
      teamA: teamA.deploymentTransaction()?.hash ?? null,
      teamB: teamB.deploymentTransaction()?.hash ?? null,
      initializePool: initReceipt?.hash ?? null
    }
  };

  await writeFile("deployment.json", `${JSON.stringify(record, null, 2)}\n`, "utf8");
  console.log("Wrote deployment.json");
}

async function resolvePoolManager(chainId: bigint, deployerAddress: string, ethers: any) {
  if (process.env.POOL_MANAGER_ADDRESS) {
    return { address: getAddress(process.env.POOL_MANAGER_ADDRESS), transactionHash: null };
  }

  if (chainId === XLAYER_CHAIN_ID) {
    return { address: getAddress(DEFAULT_XLAYER_POOL_MANAGER), transactionHash: null };
  }

  const poolManager = await ethers.deployContract("LocalPoolManager", [deployerAddress]);
  await poolManager.waitForDeployment();
  return {
    address: await poolManager.getAddress(),
    transactionHash: poolManager.deploymentTransaction()?.hash ?? null
  };
}

function findSalt(deployer: string, initCode: string) {
  const initCodeHash = keccak256(initCode);
  for (let i = 0n; i < 1_000_000n; i += 1n) {
    const salt = zeroPadValue(toBeHex(i), 32);
    const hookAddress = getCreate2Address(deployer, salt, initCodeHash);
    if ((BigInt(hookAddress) & HOOK_FLAG_MASK) === HOOK_FLAGS) {
      return { salt, hookAddress };
    }
  }

  throw new Error("No valid hook salt found in 1,000,000 iterations.");
}

function getCreate2Address(deployer: string, salt: string, initCodeHash: string) {
  const packed = ethersPackedCreate2(deployer, salt, initCodeHash);
  return getAddress(`0x${keccak256(packed).slice(-40)}`);
}

function ethersPackedCreate2(deployer: string, salt: string, initCodeHash: string) {
  return `0xff${deployer.slice(2)}${salt.slice(2)}${initCodeHash.slice(2)}`;
}

function sortCurrencies(tokenA: string, tokenB: string) {
  return BigInt(tokenA) < BigInt(tokenB) ? [getAddress(tokenA), getAddress(tokenB)] : [getAddress(tokenB), getAddress(tokenA)];
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
