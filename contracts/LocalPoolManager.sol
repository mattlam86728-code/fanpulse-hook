// SPDX-License-Identifier: BUSL-1.1
pragma solidity 0.8.26;

import {PoolManager} from "@uniswap/v4-periphery/lib/v4-core/src/PoolManager.sol";

contract LocalPoolManager is PoolManager {
    constructor(address initialOwner) PoolManager(initialOwner) {}
}
