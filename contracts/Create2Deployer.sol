// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

/// @title Create2Deployer
/// @notice Tiny deterministic deployer used to mine a Uniswap v4 Hook address with the correct flag bits.
contract Create2Deployer {
    event Deployed(address indexed deployed, bytes32 indexed salt);

    error DeployFailed();

    function deploy(bytes32 salt, bytes memory creationCode) external payable returns (address deployed) {
        assembly ("memory-safe") {
            deployed := create2(callvalue(), add(creationCode, 0x20), mload(creationCode), salt)
        }
        if (deployed == address(0)) revert DeployFailed();
        emit Deployed(deployed, salt);
    }

    function computeAddress(bytes32 salt, bytes32 initCodeHash) external view returns (address) {
        return address(uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), address(this), salt, initCodeHash)))));
    }
}
