// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {BaseHook} from "@uniswap/v4-periphery/src/utils/BaseHook.sol";
import {Hooks} from "@uniswap/v4-periphery/lib/v4-core/src/libraries/Hooks.sol";
import {LPFeeLibrary} from "@uniswap/v4-periphery/lib/v4-core/src/libraries/LPFeeLibrary.sol";
import {IPoolManager} from "@uniswap/v4-periphery/lib/v4-core/src/interfaces/IPoolManager.sol";
import {PoolKey} from "@uniswap/v4-periphery/lib/v4-core/src/types/PoolKey.sol";
import {BalanceDelta} from "@uniswap/v4-periphery/lib/v4-core/src/types/BalanceDelta.sol";
import {
    BeforeSwapDelta,
    BeforeSwapDeltaLibrary
} from "@uniswap/v4-periphery/lib/v4-core/src/types/BeforeSwapDelta.sol";
import {SwapParams} from "@uniswap/v4-periphery/lib/v4-core/src/types/PoolOperation.sol";

/// @title FanMomentumHook
/// @notice Uniswap v4 Hook that maps World Cup fan momentum to a dynamic LP fee override.
/// @dev Use a dynamic-fee pool (PoolKey.fee == LPFeeLibrary.DYNAMIC_FEE_FLAG).
contract FanMomentumHook is BaseHook, Ownable {
    using BeforeSwapDeltaLibrary for BeforeSwapDelta;

    bytes32 public constant DEFAULT_TEAM_ID = keccak256("WORLD_CUP");
    uint24 public constant MIN_FEE = 500; // 0.05%
    uint24 public constant BASE_FEE = 3_000; // 0.30%
    uint24 public constant MAX_FEE = 10_000; // 1.00%
    uint16 public constant MAX_MOMENTUM_BPS = 10_000;

    struct TeamMomentum {
        string symbol;
        uint16 momentumBps;
        uint24 fee;
        uint64 updatedAt;
        bool active;
    }

    mapping(bytes32 teamId => TeamMomentum) private _teams;
    bytes32[] private _teamIds;
    bytes32 public defaultTeamId;

    event TeamRegistered(bytes32 indexed teamId, string symbol, uint16 momentumBps, uint24 fee);
    event MomentumUpdated(bytes32 indexed teamId, string symbol, uint16 momentumBps, uint24 fee);
    event FanSwapTracked(
        bytes32 indexed poolId,
        address indexed sender,
        bytes32 indexed teamId,
        uint24 fee,
        bool zeroForOne,
        int256 amountSpecified
    );

    error InvalidFee(uint24 fee);
    error InvalidMomentum(uint16 momentumBps);
    error TeamNotActive(bytes32 teamId);

    constructor(IPoolManager manager, address initialOwner) BaseHook(manager) Ownable(initialOwner) {
        defaultTeamId = DEFAULT_TEAM_ID;
        _registerTeam(DEFAULT_TEAM_ID, "WORLD_CUP", 5_000);
        _registerTeam(keccak256("BRA"), "BRA", 6_200);
        _registerTeam(keccak256("ARG"), "ARG", 5_700);
        _registerTeam(keccak256("FRA"), "FRA", 5_400);
    }

    function getHookPermissions() public pure override returns (Hooks.Permissions memory) {
        return Hooks.Permissions({
            beforeInitialize: false,
            afterInitialize: false,
            beforeAddLiquidity: false,
            afterAddLiquidity: false,
            beforeRemoveLiquidity: false,
            afterRemoveLiquidity: false,
            beforeSwap: true,
            afterSwap: true,
            beforeDonate: false,
            afterDonate: false,
            beforeSwapReturnDelta: false,
            afterSwapReturnDelta: false,
            afterAddLiquidityReturnDelta: false,
            afterRemoveLiquidityReturnDelta: false
        });
    }

    function hookFlags() external pure returns (uint160) {
        return Hooks.BEFORE_SWAP_FLAG | Hooks.AFTER_SWAP_FLAG;
    }

    function teamCount() external view returns (uint256) {
        return _teamIds.length;
    }

    function teamIdAt(uint256 index) external view returns (bytes32) {
        return _teamIds[index];
    }

    function getTeam(bytes32 teamId) external view returns (TeamMomentum memory) {
        return _activeTeam(teamId);
    }

    function registerTeam(bytes32 teamId, string calldata symbol, uint16 momentumBps) external onlyOwner {
        _registerTeam(teamId, symbol, momentumBps);
    }

    function updateMomentum(bytes32 teamId, uint16 momentumBps) external onlyOwner {
        TeamMomentum storage team = _teams[teamId];
        if (!team.active) revert TeamNotActive(teamId);
        if (momentumBps > MAX_MOMENTUM_BPS) revert InvalidMomentum(momentumBps);

        team.momentumBps = momentumBps;
        team.fee = _feeFromMomentum(momentumBps);
        team.updatedAt = uint64(block.timestamp);

        emit MomentumUpdated(teamId, team.symbol, momentumBps, team.fee);
    }

    function quoteFee(bytes32 teamId) external view returns (uint24) {
        return _activeTeam(teamId).fee;
    }

    function decodeTeamId(bytes calldata hookData) public view returns (bytes32) {
        if (hookData.length == 0) return defaultTeamId;
        return abi.decode(hookData, (bytes32));
    }

    function _beforeSwap(address, PoolKey calldata, SwapParams calldata, bytes calldata hookData)
        internal
        view
        override
        returns (bytes4, BeforeSwapDelta, uint24)
    {
        bytes32 teamId = decodeTeamId(hookData);
        uint24 fee = _activeTeam(teamId).fee | LPFeeLibrary.OVERRIDE_FEE_FLAG;
        return (BaseHook.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, fee);
    }

    function _afterSwap(
        address sender,
        PoolKey calldata key,
        SwapParams calldata params,
        BalanceDelta,
        bytes calldata hookData
    ) internal override returns (bytes4, int128) {
        bytes32 teamId = decodeTeamId(hookData);
        uint24 fee = _activeTeam(teamId).fee;
        emit FanSwapTracked(_poolId(key), sender, teamId, fee, params.zeroForOne, params.amountSpecified);
        return (BaseHook.afterSwap.selector, 0);
    }

    function _registerTeam(bytes32 teamId, string memory symbol, uint16 momentumBps) private {
        if (momentumBps > MAX_MOMENTUM_BPS) revert InvalidMomentum(momentumBps);
        TeamMomentum storage team = _teams[teamId];
        if (!team.active) {
            _teamIds.push(teamId);
        }

        uint24 fee = _feeFromMomentum(momentumBps);
        _teams[teamId] = TeamMomentum({
            symbol: symbol,
            momentumBps: momentumBps,
            fee: fee,
            updatedAt: uint64(block.timestamp),
            active: true
        });

        emit TeamRegistered(teamId, symbol, momentumBps, fee);
    }

    function _activeTeam(bytes32 teamId) private view returns (TeamMomentum storage) {
        TeamMomentum storage team = _teams[teamId];
        if (!team.active) revert TeamNotActive(teamId);
        return team;
    }

    function _feeFromMomentum(uint16 momentumBps) private pure returns (uint24) {
        // Higher fan momentum means higher expected volatility, so the pool charges a higher LP fee.
        uint24 fee = uint24(MIN_FEE + ((uint256(MAX_FEE - MIN_FEE) * momentumBps) / MAX_MOMENTUM_BPS));
        if (fee < MIN_FEE || fee > MAX_FEE) revert InvalidFee(fee);
        return fee;
    }

    function _poolId(PoolKey calldata key) private pure returns (bytes32) {
        return keccak256(abi.encode(key.currency0, key.currency1, key.fee, key.tickSpacing, key.hooks));
    }
}
